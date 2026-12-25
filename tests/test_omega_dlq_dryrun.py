from __future__ import annotations

import subprocess
from pathlib import Path


def test_omega_dlq_dryrun_help_exits_zero() -> None:
    repo_root = Path(__file__).resolve().parents[1]
    proc = subprocess.run(
        ["./bin/omega-dlq-dryrun", "--help"],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    assert "--dlq-topic" in proc.stdout
