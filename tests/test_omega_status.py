from __future__ import annotations

import subprocess
from pathlib import Path


def test_omega_status_runs_cleanly() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    proc = subprocess.run(
        ["./bin/omega-status"],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    assert "OMEGA Workspace Status" in proc.stdout
    assert "Branch:" in proc.stdout
