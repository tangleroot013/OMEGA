from __future__ import annotations

import contextlib
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent
SCRIPT_PATH = REPO_ROOT / "scripts" / "verify_manifest_and_leaks.sh"


class TestManifestSymlinkGuard(unittest.TestCase):
    def setUp(self) -> None:
        self.assertTrue(SCRIPT_PATH.is_file(), f"Missing script: {SCRIPT_PATH}")
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / "real.txt").write_text("ok\n", encoding="utf-8")

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _run_script(
        self, mode: str, manifest_path: Path, cwd: Path | None = None
    ) -> subprocess.CompletedProcess[str]:
        env = os.environ.copy()
        env["LC_ALL"] = "C"
        env["REPO_ROOT"] = str(self.root)
        env["MANIFEST_PATH"] = str(manifest_path)
        return subprocess.run(
            ["bash", str(SCRIPT_PATH), mode],
            cwd=str(cwd or self.root),
            env=env,
            text=True,
            capture_output=True,
            check=False,
        )

    def test_write_refuses_symlink_and_preserves_existing_manifest(self) -> None:
        manifest = self.root / "MANIFEST.sha256"
        sentinel = "deadbeef" * 8 + "  real.txt\n"
        manifest.write_text(sentinel, encoding="utf-8")

        outside = self.root / "outside.txt"
        outside.write_text("external\n", encoding="utf-8")
        link_path = self.root / "linked.txt"
        try:
            os.symlink(outside, link_path)
        except (NotImplementedError, OSError) as exc:
            self.skipTest(f"symlink creation not supported: {exc}")

        res = self._run_script("write", manifest)
        self.assertEqual(res.returncode, 2)
        self.assertIn("symlink refused: linked.txt", res.stderr)
        self.assertEqual(manifest.read_text(encoding="utf-8"), sentinel)

    def test_write_refuses_indexed_symlink_in_git_repo(self) -> None:
        import shutil

        if shutil.which("git") is None:
            self.skipTest("git not available")

        self._init_git_repo()
        manifest = self.root / "MANIFEST.sha256"
        sentinel = "cafebabe" * 8 + "  real.txt\n"
        manifest.write_text(sentinel, encoding="utf-8")

        # Create a gitlink/symlink entry (mode 120000) directly in the index.
        blob_oid = subprocess.run(
            ["git", "hash-object", "-w", "--stdin"],
            cwd=self.root,
            input="/etc/passwd",
            text=True,
            capture_output=True,
            check=True,
        ).stdout.strip()
        subprocess.run(
            ["git", "update-index", "--add", "--cacheinfo", f"120000,{blob_oid},idx_link.txt"],
            cwd=self.root,
            check=True,
        )

        # Materialize a symlink on disk when supported so [ -L ] also triggers.
        link_path = self.root / "idx_link.txt"
        with contextlib.suppress(NotImplementedError, OSError):
            os.symlink("/etc/passwd", link_path)

        res = self._run_script("write", manifest)
        self.assertEqual(res.returncode, 2)
        self.assertIn("symlink refused: idx_link.txt", res.stderr)
        self.assertEqual(manifest.read_text(encoding="utf-8"), sentinel)

    def _init_git_repo(self) -> None:
        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)
        subprocess.run(["git", "config", "user.name", "test"], cwd=self.root, check=True)
        subprocess.run(
            ["git", "config", "user.email", "test@example.invalid"], cwd=self.root, check=True
        )
        subprocess.run(["git", "add", "real.txt"], cwd=self.root, check=True)
        subprocess.run(["git", "commit", "-q", "-m", "init"], cwd=self.root, check=True)

    def test_write_refuses_symlinked_manifest_target(self) -> None:
        outside_manifest = self.root / "outside_MANIFEST.sha256"
        outside_sentinel = "0" * 64 + "  outside.txt\n"
        outside_manifest.write_text(outside_sentinel, encoding="utf-8")

        manifest_link = self.root / "MANIFEST.sha256"
        try:
            os.symlink(outside_manifest, manifest_link)
        except (NotImplementedError, OSError) as exc:
            self.skipTest(f"symlink creation not supported: {exc}")

        res = self._run_script("write", manifest_link)
        self.assertEqual(res.returncode, 2)
        self.assertIn("symlinked manifest refused:", res.stderr)
        self.assertTrue(manifest_link.is_symlink())
        self.assertEqual(outside_manifest.read_text(encoding="utf-8"), outside_sentinel)

    def test_check_refuses_symlinked_parent_dir_for_missing_entry(self) -> None:
        real_dir = self.root / "real_dir"
        real_dir.mkdir()

        link_dir = self.root / "linked_dir"
        try:
            os.symlink(real_dir, link_dir)
        except (NotImplementedError, OSError) as exc:
            self.skipTest(f"symlink creation not supported: {exc}")

        missing_entry = link_dir / "does_not_exist.txt"
        self.assertFalse(missing_entry.exists())

        manifest = self.root / "MANIFEST.sha256"
        manifest.write_text(f"{'0' * 64}  linked_dir/does_not_exist.txt\n", encoding="utf-8")

        res = self._run_script("check", manifest)
        self.assertEqual(res.returncode, 2)
        self.assertIn("symlinked parent directory refused:", res.stderr)


if __name__ == "__main__":
    unittest.main()
