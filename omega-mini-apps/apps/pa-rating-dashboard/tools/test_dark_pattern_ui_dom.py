import shutil
import subprocess
import unittest
from pathlib import Path


class TestDarkPatternUIDOM(unittest.TestCase):
    def test_dom_banner_counters_and_filters(self) -> None:
        node_bin = shutil.which("node")
        self.assertIsNotNone(node_bin, "node binary is required to run verify_dark_pattern_ui.mjs")
        script_path = Path(__file__).resolve().parent / "verify_dark_pattern_ui.mjs"
        proc = subprocess.run(
            [node_bin, str(script_path)],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(
            proc.returncode,
            0,
            msg=f"DOM verification failed (exit={proc.returncode}):\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
        )
        self.assertIn("PASS:", proc.stdout)


if __name__ == "__main__":
    unittest.main()
