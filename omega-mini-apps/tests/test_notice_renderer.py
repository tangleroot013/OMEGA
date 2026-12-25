import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _load_renderer():
    path = ROOT / "scripts" / "notice_renderer.py"
    spec = importlib.util.spec_from_file_location("notice_renderer", path)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    return mod


def test_render_question_notice_uses_finding_and_citations():
    mod = _load_renderer()
    case = json.loads(
        (ROOT / "data-pond/sample-case/sample_bill_denial.json").read_text(encoding="utf-8")
    )
    finding = json.loads(
        (ROOT / "data-pond/sample-case/sample_finding.json").read_text(encoding="utf-8")
    )
    draft = mod.render_question_notice(case=case, finding=finding)

    assert draft.template_id == "TEMPLATE_QUESTION_1"
    assert "Verdict: Question this" in draft.body_markdown
    assert "350.00 difference" in draft.body_markdown
    assert "PS-037" in draft.body_markdown
    assert draft.citations and draft.citations[0]["id"] == "PS-037"
    assert "not legal or medical advice" in draft.body_markdown.lower()
    assert "Do not pay the difference yet" in draft.body_markdown
    assert "Phone call script" in draft.body_markdown
    assert draft.headline == "Bill amount is higher than the EOB patient responsibility shown."
    assert "Do not pay the difference yet" in draft.recommended_next_step
    assert any(f["label"] == "reference" for f in draft.call_script_fields)
