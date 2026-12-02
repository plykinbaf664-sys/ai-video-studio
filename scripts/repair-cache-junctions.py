"""Restore reviewed Windows cache junctions from a local recovery directory."""

import argparse
import json
import os
from pathlib import Path
import re
import runpy
import stat
import subprocess
import sys


cleanup = runpy.run_path(str(Path(__file__).with_name("clean-local-temp.py")))
is_link = cleanup["is_link"]
plain_directory = cleanup["plain_directory"]
select_cache = cleanup["select_cache"]


def require_junction(path, target):
    info = path.lstat()
    if getattr(info, "st_reparse_tag", None) != stat.IO_REPARSE_TAG_MOUNT_POINT:
        raise ValueError(f"Expected a junction: {path}")
    linked = Path(str(path.readlink()).removeprefix("\\\\?\\"))
    if linked != target or path.resolve(strict=True) != target:
        raise ValueError(f"Junction target differs from {target}: {path}")


def inspect_entry(path, backup_link, target):
    plain_directory(backup_link.parent)
    plain_directory(path.parent)
    target = plain_directory(target)
    require_junction(backup_link, target)
    info = path.lstat()
    if is_link(info):
        require_junction(path, target)
        return "already-correct"
    if not stat.S_ISDIR(info.st_mode) or next(path.iterdir(), None) is not None:
        raise ValueError(f"Expected an empty ordinary directory: {path}")
    return "restore"


def create_junction(path, target):
    subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
         "$ErrorActionPreference = 'Stop'; New-Item -ItemType Junction "
         "-Path $env:AI_VIDEO_JUNCTION_PATH -Target $env:AI_VIDEO_JUNCTION_TARGET | Out-Null"],
        env={**os.environ, "AI_VIDEO_JUNCTION_PATH": str(path), "AI_VIDEO_JUNCTION_TARGET": str(target)},
        check=True, timeout=30,
    )


def restore_entry(path, backup_link, target):
    if inspect_entry(path, backup_link, target) == "already-correct":
        return
    path.rmdir()
    try:
        create_junction(path, target)
    except (OSError, subprocess.SubprocessError):
        try:
            path.lstat()
        except FileNotFoundError:
            path.mkdir()
        raise
    require_junction(path, target)


def main(argv=None, workspace=Path(__file__).absolute().parents[1]):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--linked-cache-target", required=True, type=Path)
    parser.add_argument("--job", action="append", default=[])
    parser.add_argument("--whisper-target", type=Path)
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args(argv)
    if os.name != "nt":
        parser.error("Junction repair requires Windows")
    if not args.job and args.whisper_target is None:
        parser.error("Provide at least one --job or an explicit --whisper-target")
    for job in args.job:
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", job):
            parser.error(f"Invalid job ID: {job}")

    workspace = plain_directory(workspace)
    cache = select_cache(workspace, args.linked_cache_target)
    backup = plain_directory(workspace / ".cache_backup")
    public = workspace / "public"
    expected = {Path("runtime/jobs") / job / "bundle/public": public for job in args.job}
    if args.whisper_target is not None:
        expected[Path("whisper")] = args.whisper_target
    entries = [(cache / relative, backup / relative, target) for relative, target in expected.items()]
    report = [{"path": str(path), "target": str(target), "state": inspect_entry(path, backup_link, target)}
              for path, backup_link, target in entries]
    print(json.dumps({"mode": "apply" if args.apply else "dry-run", "junctions": report}, indent=2), flush=True)
    if args.apply:
        for path, backup_link, target in entries:
            select_cache(workspace, args.linked_cache_target)
            restore_entry(path, backup_link, target)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(str(error))
