#!/usr/bin/env python3
"""Zero-dependency validator and deadline calculator for PA public health notices."""

from __future__ import annotations

import calendar
import json
import sys
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any


@dataclass(frozen=True)
class ValidationFinding:
    code: str
    severity: str  # "ERROR" | "WARN"
    message: str


VALID_ACTION_TYPES = frozenset(
    {
        "ELIGIBILITY",
        "INTERNAL_APPEAL",
        "EXTERNAL_REVIEW",
        "HEARING_ESCALATION",
    }
)


def parse_iso_date(value: str) -> date:
    return date.fromisoformat(value)


def add_months(base: date, months: int) -> date:
    month_idx = (base.month - 1) + months
    year = base.year + month_idx // 12
    month = (month_idx % 12) + 1
    day = min(base.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def resolve_anchor_date(notice: dict[str, Any]) -> tuple[date, list[ValidationFinding]]:
    findings: list[ValidationFinding] = []
    clock_basis = notice["clock_basis"]
    notice_date = parse_iso_date(notice["notice_date"])

    if clock_basis == "NOTICE_DATE":
        return notice_date, findings

    if clock_basis == "FINAL_DETERMINATION_DATE":
        raw = notice.get("final_determination_date") or notice["notice_date"]
        return parse_iso_date(raw), findings

    if clock_basis == "RECEIPT_DATE_PRESUMED_5D":
        offset = notice.get("presumed_receipt_offset_days")
        if offset is None or not isinstance(offset, int) or offset < 1:
            findings.append(
                ValidationFinding(
                    "MISSING_RECEIPT_OFFSET",
                    "ERROR",
                    "RECEIPT_DATE_PRESUMED_5D requires integer presumed_receipt_offset_days >= 1.",
                )
            )
            offset = 5
        actual_receipt = notice.get("actual_receipt_date")
        if actual_receipt:
            if not notice.get("rebuttal_evidence_ref"):
                findings.append(
                    ValidationFinding(
                        "UNSUBSTANTIATED_REBUTTAL",
                        "WARN",
                        "Overriding presumed receipt date should include rebuttal_evidence_ref.",
                    )
                )
            return parse_iso_date(actual_receipt), findings
        return notice_date + timedelta(days=offset), findings

    findings.append(
        ValidationFinding(
            "UNKNOWN_CLOCK_BASIS",
            "ERROR",
            f"Unsupported clock_basis: {clock_basis}",
        )
    )
    return notice_date, findings


def compute_deadlines(notice: dict[str, Any]) -> dict[str, Any]:
    program = notice["program"]
    action_type = notice[
        "action_type"
    ]  # ELIGIBILITY | INTERNAL_APPEAL | EXTERNAL_REVIEW | HEARING_ESCALATION
    notice_date = parse_iso_date(notice["notice_date"])
    effective_date_str = notice.get("action_effective_date")
    effective_date = parse_iso_date(effective_date_str) if effective_date_str else None

    anchor, findings = resolve_anchor_date(notice)

    if action_type not in VALID_ACTION_TYPES:
        findings.append(
            ValidationFinding(
                "UNKNOWN_ACTION_TYPE",
                "ERROR",
                f"Unsupported action_type: {action_type}",
            )
        )

    # Program & venue guards
    excludes_pid = bool(
        notice.get("excludes_pid_external_review", program in ("MEDICAID_MA", "CHIP"))
    )
    if program in ("MEDICAID_MA", "CHIP") and action_type == "EXTERNAL_REVIEW":
        if notice.get("venue_type") == "PID_COMMERCIAL_PORTAL" or not excludes_pid:
            findings.append(
                ValidationFinding(
                    "INVALID_PID_ROUTING",
                    "ERROR",
                    f"{program} cannot use PID commercial external review; route to MCO/state grievance process.",
                )
            )

    if effective_date is not None and effective_date < notice_date:
        findings.append(
            ValidationFinding(
                "EFFECTIVE_BEFORE_NOTICE",
                "WARN",
                "action_effective_date is earlier than notice_date; verify retroactive or corrected notice.",
            )
        )

    deadlines: dict[str, str | None] = {}
    authority = ""

    if action_type in VALID_ACTION_TYPES:
        if program in ("MEDICAID_MA", "CHIP"):
            if action_type == "ELIGIBILITY":
                authority = "55 Pa. Code § 275.3(b); 55 Pa. Code § 275.4; 42 CFR § 435.916"
                deadlines["appeal_due"] = (anchor + timedelta(days=30)).isoformat()
                deadlines["no_notice_or_inaction_due"] = (anchor + timedelta(days=60)).isoformat()
                deadlines["agency_error_six_month_due"] = add_months(anchor, 6).isoformat()
                deadlines["aid_paid_pending_before"] = (
                    (effective_date - timedelta(days=1)).isoformat() if effective_date else None
                )
                deadlines["missed_renewal_reopening_due"] = add_months(anchor, 3).isoformat()
            elif action_type == "INTERNAL_APPEAL":
                authority = "MCO/CHIP plan appeal notice & DHS grievance rules"
                deadlines["plan_appeal_due"] = (anchor + timedelta(days=60)).isoformat()
                deadlines["plan_standard_decision_due"] = (anchor + timedelta(days=30)).isoformat()
                deadlines["plan_expedited_decision_due"] = "72h_from_receipt"
            elif action_type == "EXTERNAL_REVIEW":
                authority = "External Grievance Review Process (MCO/DHS)"
                deadlines["external_review_notes"] = (
                    "Use MCO/state External Grievance Review, not PID."
                )
            elif action_type == "HEARING_ESCALATION":
                authority = "DHS BHA / PA Commonwealth Court"
                deadlines["judicial_review_due"] = (anchor + timedelta(days=30)).isoformat()

        elif program == "MEDICARE":
            level = notice.get("medicare_level", 1)
            aic = notice.get("amount_in_controversy_usd")
            authority = "42 CFR § 405.942; CMS CY 2026/2027 Amount-in-Controversy rules"
            if level == 1:
                deadlines["redetermination_due"] = (anchor + timedelta(days=120)).isoformat()
            elif level == 2:
                deadlines["qic_reconsideration_due"] = (anchor + timedelta(days=180)).isoformat()
            elif level in (3, 4, 5):
                deadlines["next_level_due"] = (anchor + timedelta(days=60)).isoformat()
                req_aic = None
                if level == 3:
                    req_aic = 200.0
                elif level == 5:
                    req_aic = 2000.0 if anchor >= date(2027, 1, 1) else 1960.0
                if req_aic is not None and (aic is None or float(aic) < req_aic):
                    findings.append(
                        ValidationFinding(
                            "MEDICARE_AIC_BELOW_THRESHOLD",
                            "ERROR",
                            f"Level {level} requires AIC >= ${req_aic:.2f} for anchor {anchor.isoformat()}; got {aic}.",
                        )
                    )

        elif program == "PENNIE":
            if action_type == "ELIGIBILITY":
                authority = "45 CFR §§ 155.500–155.555 (45 CFR § 155.520)"
                deadlines["eligibility_appeal_due"] = (anchor + timedelta(days=90)).isoformat()
                deadlines["hhs_appeal_of_state_decision_due"] = (
                    anchor + timedelta(days=30)
                ).isoformat()
            elif action_type == "EXTERNAL_REVIEW":
                authority = "45 CFR § 147.136; 40 P.S. § 991.2164e (PA Act 146 of 2022)"
                deadlines["pid_external_review_due"] = add_months(anchor, 4).isoformat()
                deadlines["iro_additional_info_due"] = (anchor + timedelta(days=15)).isoformat()
                deadlines["iro_standard_decision_due"] = (anchor + timedelta(days=45)).isoformat()
            else:
                authority = "Insurer internal appeal notice"
                deadlines["plan_internal_appeal_due"] = "per_insurer_notice"

        else:
            findings.append(
                ValidationFinding("UNKNOWN_PROGRAM", "ERROR", f"Unsupported program: {program}")
            )
    elif program not in ("MEDICAID_MA", "CHIP", "MEDICARE", "PENNIE"):
        findings.append(
            ValidationFinding("UNKNOWN_PROGRAM", "ERROR", f"Unsupported program: {program}")
        )

    has_errors = any(f.severity == "ERROR" for f in findings)
    return {
        "valid": not has_errors,
        "program": program,
        "action_type": action_type,
        "clock_basis": notice["clock_basis"],
        "notice_date": notice_date.isoformat(),
        "anchor_date": anchor.isoformat(),
        "authority": authority,
        "deadlines": deadlines,
        "findings": [f.__dict__ for f in findings],
    }


def _self_test_fixtures() -> list[dict[str, Any]]:
    return [
        {
            "program": "MEDICAID_MA",
            "action_type": "ELIGIBILITY",
            "clock_basis": "NOTICE_DATE",
            "notice_date": "2027-01-10",
            "action_effective_date": "2027-01-25",
        },
        {
            "program": "MEDICAID_MA",
            "action_type": "EXTERNAL_REVIEW",
            "clock_basis": "NOTICE_DATE",
            "notice_date": "2027-01-10",
            "venue_type": "PID_COMMERCIAL_PORTAL",
            "excludes_pid_external_review": False,
        },
        {
            "program": "MEDICARE",
            "action_type": "HEARING_ESCALATION",
            "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
            "presumed_receipt_offset_days": 5,
            "notice_date": "2027-01-05",
            "medicare_level": 5,
            "amount_in_controversy_usd": 1960,
        },
        {
            "program": "PENNIE",
            "action_type": "EXTERNAL_REVIEW",
            "clock_basis": "FINAL_DETERMINATION_DATE",
            "notice_date": "2027-02-01",
            "final_determination_date": "2027-02-01",
        },
    ]


def main(argv: list[str]) -> int:
    if len(argv) == 1 or argv[1] == "--test":
        results = [compute_deadlines(item) for item in _self_test_fixtures()]
        print(json.dumps(results, indent=2))
        return 0

    with open(argv[1], encoding="utf-8") as handle:
        payload = json.load(handle)

    records = payload if isinstance(payload, list) else [payload]
    results = [compute_deadlines(record) for record in records]
    print(json.dumps(results, indent=2))
    return 0 if all(item["valid"] for item in results) else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
