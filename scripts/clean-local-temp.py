"""Preview or remove abandoned local Chromium profiles and test fixtures."""

import argparse
from datetime import datetime, timezone
import errno
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import time


JOB = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
PROFILE = re.compile(r"puppeteer_dev_chrome_profile-[A-Za-z0-9]{6}")
QWEN_FIXTURE = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")
CHROME_DIRECTORIES = {
    "component_crx_cache", "Crashpad", "Default", "extensions_crx_cache",
    "GPUPersistentCache", "GrShaderCache", "optimization_guide_model_store",
    "OptimizationGuideModelsManifest", "Safe Browsing", "segmentation_platform", "ShaderCache",
}
CHROME_FILES = {
    "BrowserMetrics-spare.pma", "BrowserMetrics-spare.pma.tmp", "DevToolsActivePort",
    "Last Browser", "Last Version", "Local State", "Variations", "VariationsSafeSeedV2",
    "VariationsSeedV2",
}
CHROME_FILE_SUFFIXES = {
    "", ".baf", ".baj", ".binarypb", ".dat", ".db", ".db-journal", ".db-wal",
    ".dmp", ".journal", ".log", ".model", ".old", ".pb", ".pma", ".tflite", ".tmp",
}
CHROME_JSON_FILES = {"manifest.json", "metadata.json", "verified_contents.json"}
PROTECTED_DIRECTORIES = {
    "archives", "artifacts", "generated", "history", "inbox", "models", "out", "public",
    "recovery", "whisper",
}
SCHEDULED_MIN_AGE_NS = 60 * 60 * 1_000_000_000


def is_link(info):
    return stat.S_ISLNK(info.st_mode) or bool(
        getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    )


def plain_directory(path):
    path = Path(os.path.abspath(path))
    for parent in (*reversed(path.parents), path):
        info = parent.lstat()
        if is_link(info) or not stat.S_ISDIR(info.st_mode):
            raise ValueError(f"Expected a plain directory: {parent}")
    return path


def select_cache(workspace, linked_cache_target):
    cache = workspace / ".cache"
    info = cache.lstat()
    if is_link(info):
        if linked_cache_target is None or getattr(info, "st_reparse_tag", None) != stat.IO_REPARSE_TAG_MOUNT_POINT:
            raise ValueError("A .cache junction requires --linked-cache-target with its exact target")
        actual_target = cache.readlink()
        if str(actual_target).startswith("\\\\?\\"):
            actual_target = Path(str(actual_target)[4:])
        cache_root = plain_directory(linked_cache_target)
        if actual_target != cache_root or cache.resolve(strict=True) != cache_root:
            raise ValueError("The explicit cache path does not match the .cache junction target")
        return cache_root
    if linked_cache_target is not None:
        raise ValueError("--linked-cache-target is only valid for a .cache junction")
    cache_root = plain_directory(cache)
    if cache.resolve(strict=True) != cache_root:
        raise ValueError(f"Unexpected resolved cache root: {cache_root}")
    return cache_root


def children(path):
    try:
        plain_directory(path)
    except FileNotFoundError:
        return []
    return sorted(path.iterdir())


def named_children(parent, pattern):
    return (entry for entry in children(parent) if pattern.fullmatch(entry.name))


def candidates(cache):
    for jobs, temp_name in ((cache / "runtime" / "jobs", "tmp"), (cache / "jobs", "boundary-temp")):
        for job in named_children(jobs, JOB):
            if stat.S_ISDIR(job.lstat().st_mode):
                yield from named_children(job / temp_name, PROFILE)
    yield from named_children(cache / "qwen-tests", QWEN_FIXTURE)


def tree_entries(path, candidate):
    if not path.is_relative_to(candidate):
        raise ValueError(f"Path escaped the cleanup candidate: {path}")
    if path == candidate:
        plain_directory(path.parent)
    info = path.lstat()
    directory = stat.S_ISDIR(info.st_mode)
    if is_link(info) or not (directory or stat.S_ISREG(info.st_mode)):
        raise ValueError(f"Unexpected cleanup entry: {path}")
    if directory:
        for child in sorted(path.iterdir()):
            yield from tree_entries(child, candidate)
    yield (path, directory, 0 if directory else info.st_size, info.st_mtime_ns, info.st_ino)


def is_chrome_profile(candidate, entries):
    top_level = set()
    for path, directory, *_ in entries:
        if path == candidate:
            continue
        name = path.name
        if directory and name.lower() in PROTECTED_DIRECTORIES:
            return False
        if path.parent == candidate:
            if directory:
                if name not in CHROME_DIRECTORIES:
                    return False
            elif name not in CHROME_FILES and not re.fullmatch(r"Local State[0-9a-f-]{36}\.tmp", name):
                return False
            top_level.add(name)
        elif not directory and name not in CHROME_JSON_FILES and path.suffix.lower() not in CHROME_FILE_SUFFIXES:
            return False
    if not {"Default", "DevToolsActivePort", "Local State"} <= top_level:
        return False
    port = candidate / "DevToolsActivePort"
    if port.stat().st_size > 128:
        return False
    try:
        marker = port.read_text(encoding="ascii").strip()
    except UnicodeError:
        return False
    return bool(re.fullmatch(r"[0-9]{1,5}\n/devtools/browser/[0-9a-f-]{36}", marker))


def plan_cleanup(cache):
    plan = {}
    for candidate in sorted(candidates(cache)):
        entries = list(tree_entries(candidate, candidate))
        if not entries[-1][1]:
            continue
        if candidate.parent.name == "qwen-tests":
            attempt = candidate / "attempt.json"
            if len(entries) != 2 or entries[0][0] != attempt or entries[0][1]:
                continue
            try:
                record = json.loads(attempt.read_text(encoding="utf-8"))
            except (UnicodeError, ValueError):
                continue
            if record != {"status": "started", "payloadSha256": "test"}:
                continue
        elif not is_chrome_profile(candidate, entries):
            continue
        plan[candidate] = entries
    return plan


def blocking_processes(workspace, cache):
    # Return identifiers only. Command lines can contain private arguments.
    check = r"""
$ErrorActionPreference = 'Stop'
$names = '^(node|nodejs|bun|deno|chrome|chrome-headless-shell|chromium|msedge)$'
$processes = @(Get-Process | Where-Object ProcessName -Match $names)
$details = @{}
if ($processes.Count) {
    try {
        foreach ($process in Get-CimInstance -ClassName Win32_Process) {
            $details[[int]$process.ProcessId] = $process.CommandLine
        }
    } catch {
        # If Windows denies access, every unidentified process blocks deletion.
        $details = @{}
    }
}
foreach ($process in $processes) {
    $command = $details[[int]$process.Id]
    if ($command) { $command = $command.Replace('/', '\') }
    if (-not $command -or
        $command.IndexOf($env:AI_VIDEO_CLEANUP_WORKSPACE, [StringComparison]::OrdinalIgnoreCase) -ge 0 -or
        $command.IndexOf($env:AI_VIDEO_CLEANUP_CACHE, [StringComparison]::OrdinalIgnoreCase) -ge 0 -or
        $command -match 'puppeteer_dev_chrome_profile-|(?:^|\s)--test(?:[\s=]|$)|(?:scripts|tests)\\|remotion') {
        Write-Output "$($process.ProcessName):$($process.Id)"
    }
}
"""
    result = subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", check],
        env={**os.environ, "AI_VIDEO_CLEANUP_WORKSPACE": str(workspace), "AI_VIDEO_CLEANUP_CACHE": str(cache)},
        capture_output=True, text=True, timeout=30,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
    )
    if result.returncode:
        raise RuntimeError("Could not check Windows processes. Cleanup is blocked.")
    return result.stdout.splitlines()


def apply_plan(plan):
    for candidate, entries in plan.items():
        if list(tree_entries(candidate, candidate)) != entries:
            raise ValueError(f"Cleanup candidate changed after preview: {candidate}")
        for path, directory, size, modified, inode in entries:
            plain_directory(path.parent)
            info = path.lstat()
            if is_link(info) or info.st_ino != inode or (
                directory and not stat.S_ISDIR(info.st_mode)
            ) or (
                not directory and (
                    not stat.S_ISREG(info.st_mode) or info.st_size != size or info.st_mtime_ns != modified
                )
            ):
                raise ValueError(f"Cleanup entry changed after preview: {path}")
            if directory:
                path.rmdir()
            else:
                path.unlink()


def require_regular_or_missing(path):
    try:
        info = path.lstat()
    except FileNotFoundError:
        return
    if is_link(info) or not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
        raise ValueError(f"Unexpected housekeeping entry: {path}")


def scheduled_cleanup(workspace, cache):
    processes = blocking_processes(workspace, cache)
    if processes:
        return {"state": "deferred", "blockingProcesses": processes[:20]}
    cutoff = time.time_ns() - SCHEDULED_MIN_AGE_NS
    plan = {path: entries for path, entries in plan_cleanup(cache).items()
            if all(entry[3] <= cutoff for entry in entries)}
    if not plan:
        return {"state": "idle"}
    processes = blocking_processes(workspace, cache)
    if processes:
        return {"state": "deferred", "blockingProcesses": processes[:20]}
    apply_plan(plan)
    return {"state": "cleaned", "directories": len(plan),
            "bytes": sum(entry[2] for entries in plan.values() for entry in entries)}


def run_scheduled(workspace, cache):
    import msvcrt

    directory = cache / "housekeeping"
    directory.mkdir(exist_ok=True)
    plain_directory(directory)
    lock = directory / "run.lock"
    status = directory / "status.json"
    staging = directory / "status.tmp"
    require_regular_or_missing(lock)
    with lock.open("a+b") as handle:
        handle.seek(0)
        try:
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        except OSError as error:
            if error.errno == errno.EACCES:
                return
            raise
        for path in (status, staging):
            require_regular_or_missing(path)
        staging.unlink(missing_ok=True)
        result = {"checkedAt": datetime.now(timezone.utc).isoformat()}
        try:
            result.update(scheduled_cleanup(workspace, cache))
        except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
            result.update(state="failed", errorType=type(error).__name__)
            raise
        finally:
            with staging.open("x", encoding="utf-8") as output:
                json.dump(result, output)
            staging.replace(status)


def main(argv=None, workspace=Path(__file__).absolute().parents[1]):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--linked-cache-target", type=Path)
    parser.add_argument("--scheduled", action="store_true")
    args = parser.parse_args(argv)
    if args.scheduled and (os.name != "nt" or not args.apply or args.linked_cache_target is None):
        parser.error("--scheduled requires Windows, --apply, and --linked-cache-target")
    workspace = plain_directory(workspace)
    cache = select_cache(workspace, args.linked_cache_target)
    if args.scheduled:
        return run_scheduled(workspace, cache)
    plan = plan_cleanup(cache)
    processes = blocking_processes(workspace, cache)
    targets = [
        {"path": str(candidate), "files": sum(not entry[1] for entry in entries),
         "bytes": sum(entry[2] for entry in entries)}
        for candidate, entries in plan.items()
    ]
    print(json.dumps({
        "mode": "apply" if args.apply else "dry-run",
        "cacheRoot": str(cache),
        "targets": targets,
        "totalBytes": sum(target["bytes"] for target in targets),
        "blockingProcesses": processes,
    }, indent=2), flush=True)
    if args.apply and plan:
        if processes or blocking_processes(workspace, cache):
            raise RuntimeError("Cleanup postponed while relevant or unidentified processes are running")
        apply_plan(plan)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(str(error))
