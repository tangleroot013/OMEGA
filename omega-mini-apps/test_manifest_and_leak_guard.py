from __future__ import annotations

import hashlib
import os
import shutil
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent
SCRIPT_PATH = REPO_ROOT / "scripts" / "verify_manifest_and_leaks.sh"


class TestManifestAndLeakGuard(unittest.TestCase):
    def setUp(self) -> None:
        self.assertTrue(SCRIPT_PATH.is_file(), f"Missing script: {SCRIPT_PATH}")
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "b.txt").write_text("beta\n", encoding="utf-8")
        (self.root / "a.txt").write_text("alpha\n", encoding="utf-8")

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _run_script(
        self, mode: str, extra_env: dict[str, str] | None = None
    ) -> subprocess.CompletedProcess[str]:
        env = os.environ.copy()
        env["LC_ALL"] = "C"
        env["REPO_ROOT"] = str(self.root)
        env["MANIFEST_PATH"] = str(self.root / "MANIFEST.sha256")
        if extra_env:
            env.update(extra_env)
        return subprocess.run(
            ["bash", str(SCRIPT_PATH), mode],
            cwd=str(self.root),
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )

    def test_write_and_check_byte_sorted_manifest(self) -> None:
        res_write = self._run_script("write")
        self.assertEqual(res_write.returncode, 0, res_write.stderr)

        manifest = self.root / "MANIFEST.sha256"
        self.assertTrue(manifest.is_file())
        if hasattr(os, "chmod"):
            self.assertEqual(stat.S_IMODE(manifest.stat().st_mode) & 0o077, 0)

        lines = manifest.read_text(encoding="utf-8").splitlines()
        paths = [line.split("  ", maxsplit=1)[1] for line in lines]
        self.assertEqual(paths, sorted(paths))

        for line in lines:
            digest, rel = line.split("  ", maxsplit=1)
            expected = hashlib.sha256((self.root / rel).read_bytes()).hexdigest()
            self.assertEqual(digest, expected)

        res_check = self._run_script("check")
        self.assertEqual(res_check.returncode, 0, res_check.stderr)

    def test_check_rejects_unsorted_or_tampered_manifest(self) -> None:
        self.assertEqual(self._run_script("write").returncode, 0)
        manifest = self.root / "MANIFEST.sha256"

        # Flip order to break LC_ALL=C byte sorting
        lines = manifest.read_text(encoding="utf-8").splitlines()
        manifest.write_text("\n".join(reversed(lines)) + "\n", encoding="utf-8")
        res_order = self._run_script("check")
        self.assertEqual(res_order.returncode, 1)
        self.assertIn("not LC_ALL=C byte-sorted", res_order.stderr)

        # Restore order, then tamper with file content
        self.assertEqual(self._run_script("write").returncode, 0)
        (self.root / "a.txt").write_text("tampered\n", encoding="utf-8")
        res_hash = self._run_script("check")
        self.assertEqual(res_hash.returncode, 1)
        self.assertIn("checksum mismatch", res_hash.stderr)

    def test_rejects_raw_identifier_leak_before_manifest_check(self) -> None:
        self.assertEqual(self._run_script("write").returncode, 0)
        (self.root / "packet.json").write_text('{"mrn": "MRN-998877"}\n', encoding="utf-8")

        res = self._run_script("check")
        self.assertEqual(res.returncode, 3)
        self.assertIn("LEAK:", res.stderr)

    def test_pre_commit_checks_staged_index_only(self) -> None:
        if shutil.which("git") is None:
            self.skipTest("git not available")

        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)
        subprocess.run(["git", "config", "user.name", "test"], cwd=self.root, check=True)
        subprocess.run(
            ["git", "config", "user.email", "test@example.invalid"], cwd=self.root, check=True
        )
        subprocess.run(["git", "add", "a.txt", "b.txt"], cwd=self.root, check=True)
        subprocess.run(["git", "commit", "-q", "-m", "init"], cwd=self.root, check=True)
        self.assertEqual(self._run_script("write").returncode, 0)
        subprocess.run(["git", "add", "MANIFEST.sha256"], cwd=self.root, check=True)

        # Unstaged leak should not trigger staged pre-commit scan
        (self.root / "unstaged.txt").write_text("MRN-1111\n", encoding="utf-8")
        res_unstaged = self._run_script("pre-commit")
        self.assertEqual(res_unstaged.returncode, 0, res_unstaged.stderr)

        # Staging the leak must fail pre-commit with exit code 3
        subprocess.run(["git", "add", "unstaged.txt"], cwd=self.root, check=True)
        res_staged = self._run_script("pre-commit")
        self.assertEqual(res_staged.returncode, 3)
        self.assertIn("staged raw identifier", res_staged.stderr)


if __name__ == "__main__":
    unittest.main()
