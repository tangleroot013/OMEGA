from __future__ import annotations

import subprocess
from pathlib import Path


def test_omega_handover_check_missing_args_returns_nonzero() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    proc = subprocess.run(
        ["./bin/omega-handover-check"],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 1
    assert "Usage:" in proc.stderr
