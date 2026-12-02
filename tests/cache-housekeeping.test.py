from datetime import datetime
import json
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
import time
import unittest
from unittest.mock import Mock, call, patch
from xml.etree import ElementTree as ET


root = Path(__file__).resolve().parents[1]
repair = runpy.run_path(str(root / "scripts/repair-cache-junctions.py"))
installer = runpy.run_path(str(root / "scripts/install-cache-housekeeping.py"))
cleanup = runpy.run_path(str(root / "scripts/clean-local-temp.py"))


@unittest.skipUnless(os.name == "nt", "Windows cache maintenance")
class CacheHousekeepingTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory(prefix=".housekeeping test-", dir=root)
        self.addCleanup(directory.cleanup)
        self.workspace = Path(directory.name)
        self.cache = self.workspace / "relocated"
        self.cache.mkdir()

    def test_only_an_empty_directory_is_restored_and_unlink_preserves_target(self):
        target = self.workspace / "public"
        target.mkdir()
        source = target / "source.mp4"
        source.write_bytes(b"original")
        backup = self.workspace / ".cache_backup"
        backup.mkdir()
        historical = backup / "public"
        moved = self.cache / "public"
        moved.mkdir()
        repair["create_junction"](historical, target)
        preserved = moved / "local.mp4"
        preserved.write_bytes(b"recovery")
        with self.assertRaisesRegex(ValueError, "empty ordinary directory"):
            repair["restore_entry"](moved, historical, target)
        self.assertEqual(preserved.read_bytes(), b"recovery")
        preserved.unlink()
        repair["restore_entry"](moved, historical, target)
        self.assertEqual(repair["inspect_entry"](moved, historical, target), "already-correct")
        historical.rmdir()
        self.assertFalse(historical.exists())
        self.assertEqual(source.read_bytes(), b"original")
        self.assertEqual((moved / source.name).read_bytes(), b"original")

    def test_wrong_backup_or_live_junction_is_refused(self):
        target = self.workspace / "public"
        wrong = self.workspace / "wrong"
        target.mkdir()
        wrong.mkdir()
        historical = self.workspace / "old-public"
        moved = self.cache / "public"
        moved.mkdir()
        repair["create_junction"](historical, wrong)
        with self.assertRaisesRegex(ValueError, "Junction target differs"):
            repair["restore_entry"](moved, historical, target)
        self.assertTrue(moved.is_dir())
        historical.rmdir()
        moved.rmdir()
        repair["create_junction"](historical, target)
        repair["create_junction"](moved, wrong)
        with self.assertRaisesRegex(ValueError, "Junction target differs"):
            repair["restore_entry"](moved, historical, target)
        self.assertEqual(moved.resolve(), wrong)

    def fixture(self, name, old):
        fixture = self.cache / "qwen-tests" / name
        fixture.mkdir(parents=True)
        attempt = fixture / "attempt.json"
        attempt.write_text('{"status":"started","payloadSha256":"test"}', encoding="utf-8")
        if old:
            timestamp = time.time() - 7200
            for entry in (attempt, fixture):
                os.utime(entry, (timestamp, timestamp))
        return fixture

    def test_scheduled_process_gate_and_one_bounded_status_file(self):
        old = self.fixture("00000000-0000-4000-8000-000000000000", old=True)
        young = self.fixture("11111111-1111-4111-8111-111111111111", old=False)
        status = self.cache / "housekeeping/status.json"
        globals_ = cleanup["scheduled_cleanup"].__globals__
        with patch.dict(globals_, blocking_processes=lambda *args, **kwargs: ["node:1"] * 40):
            cleanup["run_scheduled"](self.workspace, self.cache)
        report = json.loads(status.read_text(encoding="utf-8"))
        self.assertEqual(report["state"], "deferred")
        self.assertEqual(len(report["blockingProcesses"]), 20)
        self.assertTrue(old.exists())
        with patch.dict(globals_, blocking_processes=lambda *args, **kwargs: []):
            cleanup["run_scheduled"](self.workspace, self.cache)
        self.assertEqual(json.loads(status.read_text(encoding="utf-8"))["state"], "cleaned")
        self.assertFalse(old.exists())
        self.assertTrue(young.exists())
        self.assertEqual({path.name for path in status.parent.iterdir()}, {"status.json", "run.lock"})

    def test_late_or_failed_process_check_preserves_fixture(self):
        old = self.fixture("00000000-0000-4000-8000-000000000000", old=True)
        globals_ = cleanup["scheduled_cleanup"].__globals__
        late = Mock(side_effect=[[], ["chrome:2"]])
        with patch.dict(globals_, blocking_processes=late):
            self.assertEqual(cleanup["scheduled_cleanup"](self.workspace, self.cache)["state"], "deferred")
        self.assertEqual(late.call_args_list, [call(self.workspace, self.cache)] * 2)
        self.assertTrue(old.is_dir())
        failed = Mock(side_effect=[[], RuntimeError("Process check failed")])
        with patch.dict(globals_, blocking_processes=failed):
            with self.assertRaisesRegex(RuntimeError, "Process check failed"):
                cleanup["run_scheduled"](self.workspace, self.cache)
        status = self.cache / "housekeeping/status.json"
        self.assertEqual(json.loads(status.read_text(encoding="utf-8"))["state"], "failed")
        self.assertTrue(old.is_dir())

    def test_scheduler_definition_is_hourly_and_uses_non_admin_apply(self):
        pythonw = self.workspace / "pythonw.exe"
        xml = installer["task_xml"](self.workspace, self.cache, pythonw, "S-1-5-21-1", datetime(2026, 11, 30))
        task = ET.fromstring(xml)
        ns = {"": installer["TASK_NS"]}
        self.assertEqual(task.findtext(".//Interval", namespaces=ns), "PT1H")
        self.assertIsNone(task.find(".//Repetition/Duration", ns))
        self.assertEqual(task.findtext(".//MultipleInstancesPolicy", namespaces=ns), "IgnoreNew")
        self.assertEqual(task.findtext(".//LogonType", namespaces=ns), "InteractiveToken")
        self.assertEqual(task.findtext(".//RunLevel", namespaces=ns), "LeastPrivilege")
        self.assertEqual(task.findtext(".//Command", namespaces=ns), str(pythonw))
        self.assertEqual(task.findtext(".//Arguments", namespaces=ns), subprocess.list2cmdline([
            "-B", str(self.workspace / "scripts/clean-local-temp.py"), "--apply", "--scheduled",
            "--linked-cache-target", str(self.cache),
        ]))


if __name__ == "__main__":
    unittest.main()
