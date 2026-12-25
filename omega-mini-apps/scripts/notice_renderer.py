#!/usr/bin/env python3
"""Deterministic notice/question-letter renderer (informational, not legal/medical advice).

Fleshes out the NOTICE_RENDERER_MODULE placeholder with a safe, testable contract.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class NoticeDraft:
    template_id: str
    title: str
    body_markdown: str
    citations: tuple[dict[str, str], ...]
    limitations: tuple[str, ...]
    headline: str = ""
    recommended_next_step: str = ""
    call_script_fields: tuple[dict[str, str], ...] = ()


def _as_lines(items: Sequence[str]) -> str:
    return "\n".join(f"- {item}" for item in items)


def render_question_notice(
    *,
    case: Mapping[str, Any],
    finding: Mapping[str, Any],
    template_id: str = "TEMPLATE_QUESTION_1",
) -> NoticeDraft:
    docs = case.get("documents", {})
    why = finding.get("why_this_flag", {})
    citations = tuple(
        {
            "id": str(c.get("id", "")),
            "title": str(c.get("title", "")),
            "url": str(c.get("url", "")),
        }
        for c in why.get("citations", [])
    )
    limitations = tuple(str(x) for x in why.get("limitations", [])) or (
        "Informational only, not legal or medical advice.",
    )
    next_steps = tuple(str(x) for x in finding.get("next_steps", []))
    call_script = case.get("call_script", {})
    call_lines = [
        f"Who to call: {call_script.get('who_to_call', case.get('insurer', {}).get('name', '[INSURER/PROVIDER]'))}",
        f"Policy/claim ref: {call_script.get('reference', docs.get('eob', {}).get('id', '[REFERENCE]'))}",
        f"Ask: {call_script.get('question', 'Why is the amount I owe different from my EOB, and what is the appeal deadline?')}",
        "Write down: date, person name, reference number.",
    ]
    body = f"""# {template_id}: Question / Appeal Letter (SYNTHETIC-SAFE TEMPLATE)

> Informational only, not legal or medical advice. Confirm all facts against your documents.

## Do this next (plain language)
- **Do not pay the difference yet until you get a written explanation.**
- Call and ask for an itemized bill and the appeal deadline.

Date: {docs.get("denial_notice", {}).get("notice_date", "[DATE]")}
To: {case.get("insurer", {}).get("name", "[INSURER]")} Appeals/Grievances
From: {case.get("patient", {}).get("name", "[PATIENT]")}
RE: Bill {docs.get("bill", {}).get("id", "[BILL]")} / EOB {docs.get("eob", {}).get("id", "[EOB]")} / Notice {docs.get("denial_notice", {}).get("id", "[NOTICE]")}

## What I found (check this)
- Verdict: {finding.get("verdict", "Question this")}
- {finding.get("headline", "")}
- Arithmetic: {why.get("arithmetic", "")}

## Why I am asking
{why.get("rule", "")}

## Phone call script (copy/read aloud)
{_as_lines(call_lines)}

## Requested action
1. Provide a written explanation/itemization for the amount in question.
2. Provide the appeal/grievance process and deadline that applies to this notice.
3. Provide a written response citing the specific rule or contract provision used.

## Next steps
{_as_lines(next_steps) if next_steps else "- Save your bill, EOB, and denial notice."}

## Sources (for reference)
{_as_lines([f"{c['id']}: {c['title']} — {c['url']}" for c in citations]) if citations else "- (none provided)"}

## Limitations
{_as_lines(limitations)}
"""
    call_script_fields = tuple(
        {"label": k, "value": str(v)}
        for k, v in {
            "who_to_call": call_script.get(
                "who_to_call", case.get("insurer", {}).get("name", "[INSURER/PROVIDER]")
            ),
            "reference": call_script.get("reference", docs.get("eob", {}).get("id", "[REFERENCE]")),
            "question": call_script.get(
                "question",
                "Why is the amount I owe different from my EOB, and what is the appeal deadline?",
            ),
            "note_to_record": "Date, person name, reference number",
        }.items()
    )
    return NoticeDraft(
        template_id=template_id,
        title="Question / Appeal Letter",
        body_markdown=body,
        citations=citations,
        limitations=limitations,
        headline=str(finding.get("headline", "")),
        recommended_next_step="Do not pay the difference yet until you get a written explanation. Call and ask for an itemized bill and the appeal deadline.",
        call_script_fields=call_script_fields,
    )
