import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_sample_check_appeal_path_renders_finding_and_letter():
    # regenerate deterministically
    r = subprocess.run(
        [sys.executable, str(ROOT / "scripts/render_sample_question_letter.py")],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    assert r.returncode == 0, r.stdout + r.stderr

    case = json.loads(
        (ROOT / "data-pond/sample-case/sample_bill_denial.json").read_text(encoding="utf-8")
    )
    finding = json.loads(
        (ROOT / "data-pond/sample-case/sample_finding.json").read_text(encoding="utf-8")
    )
    letter = (ROOT / "data-pond/sample-case/sample_question_letter.md").read_text(encoding="utf-8")

    assert case["synthetic"] is True
    assert finding["verdict"] == "Question this"
    why = finding["why_this_flag"]
    assert why["inputs"]["bill_total_usd"] == "400.00"
    assert why["inputs"]["eob_patient_responsibility_usd"] == "50.00"
    assert (
        why["arithmetic"]
        == "400.00 (bill total) - 50.00 (EOB patient responsibility) = 350.00 difference"
    )
    assert why["citations"]
    ids = {c["id"] for c in why["citations"]}
    assert "PS-037" in ids
    assert all(c["url"].startswith("https://") for c in why["citations"])

    assert "SYNTHETIC SAMPLE" in letter
    assert "Verdict: Question this" in letter
    assert "Why I am seeing this" not in letter  # different heading, but must contain why section
    assert "## Why I am asking" in letter
    assert "## Sources (for reference)" in letter
    assert "not legal or medical advice" in letter.lower()
    assert "PS-037" in letter
