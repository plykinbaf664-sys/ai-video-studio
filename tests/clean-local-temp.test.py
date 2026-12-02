import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch


script = Path(__file__).resolve().parents[1] / "scripts" / "clean-local-temp.py"
spec = importlib.util.spec_from_file_location("clean_local_temp", script)
cleanup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cleanup)


class CleanupTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix=".cleanup-test-", dir=script.parents[1])
        self.addCleanup(temporary.cleanup)
        self.workspace = Path(temporary.name)
        self.cache = self.workspace / ".cache"
        self.profile = self.cache / "runtime/jobs/demo-001/tmp/puppeteer_dev_chrome_profile-abc123"
        self.design = self.cache / "design-tests/catalog-Abc123"
        self.qwen = self.cache / "qwen-tests/00000000-0000-4000-8000-000000000000"

    def write(self, directory, name, content):
        directory.mkdir(parents=True, exist_ok=True)
        file = directory / name
        file.write_bytes(content)
        return file

    def write_profile(self, directory):
        data = self.write(directory / "Default/Cache/Cache_Data", "test", b"test")
        self.write(directory, "Local State", b"{}")
        self.write(directory, "DevToolsActivePort", b"50000\n/devtools/browser/95c3dd5c-3f63-41c8-8037-1ddedd0b1d9f")
        return data

    def run_main(self, args, processes=()):
        output = io.StringIO()
        with patch.object(cleanup, "blocking_processes", return_value=processes), contextlib.redirect_stdout(output):
            cleanup.main(args, workspace=self.workspace)
        return json.loads(output.getvalue())

    def test_dry_run_and_apply_only_touch_the_allowlist(self):
        profile = self.write_profile(self.profile)
        qwen_body = b'{"status":"started","payloadSha256":"test"}'
        qwen = self.write(self.qwen, "attempt.json", qwen_body)
        protected = [
            self.write(self.cache / "jobs/demo-001", "render.mp4", b"recovery"),
            self.write(self.cache / "runtime/jobs/demo-001/tmp", "stitch.mp4", b"recovery"),
            self.write(self.cache / "runtime/jobs/demo-001/bundle/public", "source.mp4", b"source"),
            self.write(self.qwen.with_name("11111111-1111-4111-8111-111111111111"), "attempt.json", b"{}"),
            self.write(self.design, "recovery.mp4", b"design fixture name alone is insufficient"),
            self.write(self.workspace / ".cache_backup/design-tests/catalog-Abc123", "fixture.json", b"backup"),
        ]
        report = self.run_main([])
        self.assertEqual(report["mode"], "dry-run")
        profile_size = profile.stat().st_size + sum((self.profile / name).stat().st_size for name in ("Local State", "DevToolsActivePort"))
        self.assertEqual(report["totalBytes"], profile_size + len(qwen_body))
        self.assertEqual({item["path"] for item in report["targets"]}, {str(self.qwen), str(self.profile)})
        self.assertTrue(all(file.is_file() for file in (profile, qwen, *protected)))

        with self.assertRaisesRegex(RuntimeError, "processes"):
            self.run_main(["--apply"], processes=["node:123"])
        self.assertTrue(profile.is_file())
        self.run_main(["--apply"])
        self.assertTrue(all(not candidate.exists() for candidate in (self.profile, self.qwen)))
        self.assertTrue(all(file.is_file() for file in protected))

    def test_profile_shape_and_protected_content(self):
        media_profile = self.profile.with_name("puppeteer_dev_chrome_profile-Media1")
        fake_profile = self.profile.with_name("puppeteer_dev_chrome_profile-NoPort")
        self.write_profile(self.profile)
        self.write_profile(media_profile)
        protected = [
            self.write(self.profile / "models", "model.bin", b"model"),
            self.write(media_profile / "Default/Cache", "recovery.mp4", b"recovery"),
            self.write(fake_profile / "Default", "data", b"no Chromium markers"),
        ]
        self.assertEqual(self.run_main([])["targets"], [])
        self.run_main(["--apply"])
        self.assertTrue(all(file.is_file() for file in protected))

    def test_changed_candidate_is_preserved(self):
        file = self.write_profile(self.profile)
        plan = cleanup.plan_cleanup(self.cache)
        file.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "after preview"):
            cleanup.apply_plan(plan)
        self.assertEqual(file.read_bytes(), b"changed")

    @unittest.skipUnless(os.name == "nt", "Windows junction behavior")
    def test_rejects_nested_junctions_and_requires_exact_root(self):
        external = self.workspace / "excluded"
        original = self.write(external, "original", b"source")
        self.profile.mkdir(parents=True)
        junction = self.profile / "junction"
        subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(junction), str(external)], check=True, capture_output=True)
        with self.assertRaisesRegex(ValueError, "Unexpected cleanup entry"):
            self.run_main(["--apply"])
        self.assertEqual(original.read_bytes(), b"source")

        secondary = self.workspace / "another-workspace"
        secondary.mkdir()
        subprocess.run(["cmd.exe", "/d", "/c", "mklink", "/J", str(secondary / ".cache"), str(external)], check=True, capture_output=True)
        with self.assertRaisesRegex(ValueError, "requires --linked-cache-target"):
            cleanup.select_cache(secondary, None)
        with self.assertRaisesRegex(ValueError, "does not match"):
            cleanup.select_cache(secondary, self.cache)
        self.assertEqual(cleanup.select_cache(secondary, external), external)


if __name__ == "__main__":
    unittest.main()
