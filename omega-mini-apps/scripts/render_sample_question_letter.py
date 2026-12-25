#!/usr/bin/env python3
"""Render a synthetic sample Check -> Appeal path (finding + why + question letter).

Informational only. Not legal or medical advice.
"""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def money(value: str) -> Decimal:
    return Decimal(str(value))


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def source_index() -> dict[str, dict]:
    data = load_json(ROOT / "data-pond/primary_sources.json")
    return {s["id"]: s for s in data["sources"]}


def build_finding(case: dict) -> dict:
    billed = money(case["documents"]["bill"]["total_billed_usd"])
    patient_resp = money(case["documents"]["eob"]["patient_responsibility_usd"])
    diff = billed - patient_resp
    src = source_index()
    citations = []
    for ps_id in ("PS-037", "PS-055", "PS-042"):
        s = src.get(ps_id)
        if s:
            citations.append(
                {
                    "id": ps_id,
                    "title": s["title"],
                    "url": s["url"],
                    "apa_7th": s.get("apa_7th", ""),
                }
            )
    return {
        "verdict": "Question this",
        "headline": "Bill amount is higher than the EOB patient responsibility shown.",
        "why_this_flag": {
            "inputs": {
                "bill_total_usd": str(billed),
                "eob_patient_responsibility_usd": str(patient_resp),
                "eob_denial_reason_text": case["documents"]["eob"].get("denial_reason_text", ""),
            },
            "arithmetic": f"{billed} (bill total) - {patient_resp} (EOB patient responsibility) = {diff} difference",
            "rule": "Check this: the amount billed to you is higher than the amount your Explanation of Benefits (EOB) says you owe. Ask the provider/plan for a written explanation and itemized bill before paying the difference.",
            "confidence": "medium (synthetic sample; real cases require document confirmation)",
            "citations": citations,
            "limitations": [
                "Informational only, not legal or medical advice.",
                "Uses synthetic sample data; confirm all values against your actual bill/EOB/denial letter.",
                "Plan type and deadlines affect rights; do not miss appeal windows.",
            ],
        },
        "next_steps": [
            "Save the bill, EOB, and denial notice.",
            "Ask the provider for an itemized bill and written explanation of the difference.",
            "Ask the plan for the appeal/grievance deadline and submit a written appeal if you disagree.",
            "If you need help, contact Pennsylvania Insurance Department / Pennsylvania DHS or CMS No Surprises Help Desk as applicable.",
        ],
    }


def render_letter(case: dict, finding: dict) -> str:
    docs = case["documents"]
    lines = []
    lines.append("# Sample Question / Appeal Letter (SYNTHETIC)")
    lines.append("")
    lines.append(
        "> SYNTHETIC SAMPLE — not a real patient record. Informational only, not legal or medical advice."
    )
    lines.append("")
    lines.append(f"Date: {docs['denial_notice']['notice_date']}")
    lines.append(f"To: {case['insurer']['name']} Appeals/Grievances")
    lines.append(f"From: {case['patient']['name']} (sample)")
    lines.append(
        f"RE: Question about bill {docs['bill']['id']} / EOB {docs['eob']['id']} / denial notice {docs['denial_notice']['id']}"
    )
    lines.append("")
    lines.append(
        "I am writing to ask for a written explanation and to dispute the amount billed to me if it is not correct."
    )
    lines.append("")
    lines.append("## Do this next (plain language)")
    lines.append("- **Do not pay the difference yet until you get a written explanation.**")
    lines.append("- Call and ask for an itemized bill and the appeal deadline.")
    lines.append("")
    lines.append("## Phone call script (copy/read aloud)")
    lines.append(f"- Who to call: {case['insurer']['name']} billing/appeals")
    lines.append(f"- Reference: EOB {docs['eob']['id']} / Bill {docs['bill']['id']}")
    lines.append(
        '- Ask: "Why is the amount I owe different from my EOB, and what is the appeal deadline?"'
    )
    lines.append("- Write down: date, person name, reference number.")
    lines.append("")
    lines.append("## What I found (check this)")
    lines.append(f"- Verdict: {finding['verdict']}")
    lines.append(f"- {finding['headline']}")
    lines.append(f"- Bill total: ${finding['why_this_flag']['inputs']['bill_total_usd']}")
    lines.append(
        f"- EOB patient responsibility: ${finding['why_this_flag']['inputs']['eob_patient_responsibility_usd']}"
    )
    lines.append(f"- Arithmetic: {finding['why_this_flag']['arithmetic']}")
    lines.append(
        f"- EOB denial/reason text shown: {finding['why_this_flag']['inputs']['eob_denial_reason_text']}"
    )
    lines.append("")
    lines.append("## Why I am asking")
    lines.append(finding["why_this_flag"]["rule"])
    lines.append("")
    lines.append("## What I am requesting")
    lines.append(
        "1. An itemized bill and the contract/allowed-amount explanation for the difference."
    )
    lines.append(
        "2. The plan's written appeal/grievance process and deadline for this denial/charge."
    )
    lines.append("3. A written response with the specific reason and rule used.")
    lines.append("")
    lines.append("## Sources (for reference)")
    for c in finding["why_this_flag"]["citations"]:
        lines.append(f"- {c['id']}: {c['title']} — {c['url']}")
    lines.append("")
    lines.append("## Limitations")
    for lim in finding["why_this_flag"]["limitations"]:
        lines.append(f"- {lim}")
    lines.append("")
    return "\n".join(lines)


def main() -> int:
    case = load_json(ROOT / "data-pond/sample-case/sample_bill_denial.json")
    finding = build_finding(case)
    out = ROOT / "data-pond/sample-case"
    out.mkdir(parents=True, exist_ok=True)
    (out / "sample_finding.json").write_text(
        json.dumps(finding, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (out / "sample_question_letter.md").write_text(render_letter(case, finding), encoding="utf-8")
    print("WROTE sample_finding.json and sample_question_letter.md")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
