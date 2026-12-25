from __future__ import annotations

import subprocess
from pathlib import Path


def test_omega_script_convert_missing_args_and_help() -> None:
    repo_root = Path(__file__).resolve().parents[1]

    missing = subprocess.run(
        ["./bin/omega-script-convert"],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert missing.returncode == 1
    assert "Usage:" in missing.stderr
    assert "Next step:" in missing.stderr

    help_proc = subprocess.run(
        ["./bin/omega-script-convert", "--help"],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert help_proc.returncode == 0
    assert "--output" in help_proc.stdout
