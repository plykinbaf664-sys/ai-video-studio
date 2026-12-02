"""Preview, install, or inspect the current user's hourly cache housekeeping task."""

import argparse
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import re
import runpy
import subprocess
import sys
from xml.etree import ElementTree as ET


TASK_NAME = "AI Video Studio Cache Housekeeping"
TASK_NS = "http://schemas.microsoft.com/windows/2004/02/mit/task"
cleanup = runpy.run_path(str(Path(__file__).with_name("clean-local-temp.py")))


def task_xml(workspace, cache, pythonw, sid, starts):
    task = ET.fromstring(f"""<Task version="1.2" xmlns="{TASK_NS}">
  <RegistrationInfo>
    <Description>Clean validated, abandoned AI Video Studio temporary profiles and synthetic fixtures.</Description>
  </RegistrationInfo>
  <Triggers>
    <TimeTrigger>
      <Repetition><Interval>PT1H</Interval></Repetition>
      <StartBoundary />
      <Enabled>true</Enabled>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="CurrentUser">
      <UserId />
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <Hidden>true</Hidden>
    <ExecutionTimeLimit>PT10M</ExecutionTimeLimit>
  </Settings>
  <Actions Context="CurrentUser">
    <Exec><Command /><Arguments /><WorkingDirectory /></Exec>
  </Actions>
</Task>""")
    namespace = {"task": TASK_NS}
    task.find(".//task:StartBoundary", namespace).text = starts.isoformat(timespec="seconds")
    task.find(".//task:UserId", namespace).text = sid
    task.find(".//task:Command", namespace).text = str(pythonw)
    task.find(".//task:Arguments", namespace).text = subprocess.list2cmdline([
        "-B", str(workspace / "scripts/clean-local-temp.py"), "--apply", "--scheduled", "--linked-cache-target", str(cache),
    ])
    task.find(".//task:WorkingDirectory", namespace).text = str(workspace)
    ET.register_namespace("", TASK_NS)
    return ET.tostring(task, encoding="unicode")


def powershell(script, **values):
    completed = subprocess.run(
        ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference = 'Stop'\n" + script],
        env={**os.environ, "AI_VIDEO_TASK_NAME": TASK_NAME, **values},
        capture_output=True, text=True, timeout=30,
    )
    if completed.returncode:
        raise RuntimeError(completed.stderr.strip() or "Task Scheduler command failed")
    return completed.stdout.strip()


def main(argv=None, workspace=Path(__file__).absolute().parents[1]):
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--install", action="store_true")
    mode.add_argument("--inspect", action="store_true")
    parser.add_argument("--linked-cache-target", type=Path)
    args = parser.parse_args(argv)
    if os.name != "nt":
        parser.error("Task Scheduler requires Windows")
    if args.inspect:
        print(powershell("Export-ScheduledTask -TaskName $env:AI_VIDEO_TASK_NAME -TaskPath '\\'"))
        return
    if args.linked_cache_target is None:
        parser.error("Preview and installation require --linked-cache-target")

    workspace = cleanup["plain_directory"](workspace)
    cache = cleanup["select_cache"](workspace, args.linked_cache_target)
    pythonw = Path(sys.executable).with_name("pythonw.exe")
    for path in (pythonw, workspace / "scripts/clean-local-temp.py"):
        cleanup["plain_directory"](path.parent)
        if not path.is_file() or cleanup["is_link"](path.lstat()):
            raise ValueError(f"Expected a regular task file: {path}")
    sid = powershell("[System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value")
    if not re.fullmatch(r"S-\d+(?:-\d+)+", sid):
        raise RuntimeError("Could not identify the current Windows user")
    xml = task_xml(workspace, cache, pythonw, sid, datetime.now() + timedelta(minutes=1))
    if args.install:
        powershell("Register-ScheduledTask -TaskName $env:AI_VIDEO_TASK_NAME -TaskPath '\\' "
                   "-Xml $env:AI_VIDEO_TASK_XML | Out-Null", AI_VIDEO_TASK_XML=xml)
    print(json.dumps({"mode": "installed" if args.install else "dry-run", "taskName": TASK_NAME, "xml": xml}, indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(str(error))
