from __future__ import annotations

import json
import subprocess
from pathlib import Path


def test_omega_dlq_inspect_summarizes_jsonl(tmp_path: Path) -> None:
    repo_root = Path(__file__).resolve().parents[1]
    export_file = tmp_path / "dlq_sample.jsonl"
    rows = [
        {"dlq_offset": 0, "error": "validation failed", "replay_key": "s1"},
        {"dlq_offset": 1, "error": "validation failed", "replay_key": "s2"},
    ]
    export_file.write_text("\n".join(json.dumps(r) for r in rows) + "\n", encoding="utf-8")

    proc = subprocess.run(
        ["./bin/omega-dlq-inspect", str(export_file)],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    assert "Exported DLQ records: 2" in proc.stdout
    assert "2x: validation failed" in proc.stdout


def test_omega_dlq_inspect_missing_file_prints_hint(tmp_path: Path) -> None:
    repo_root = Path(__file__).resolve().parents[1]
    missing = tmp_path / "missing.jsonl"
    proc = subprocess.run(
        ["./bin/omega-dlq-inspect", str(missing)],
        cwd=repo_root,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 1
    assert "Next step:" in proc.stderr
