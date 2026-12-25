from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class AppealDeadlinePayload:
    appeal_deadline_iso: str
    appeal_days_remaining: int
    window_basis: str


@dataclass(frozen=True)
class DisputeEligibilityPayload:
    idr_eligible: bool
    nsa_protected: bool
    notice_window_days: int | None = None


@dataclass(frozen=True)
class ReasonCodePayload:
    code: str
    system: str
    summary: str
    statute_ref: str | None = None


def build_support_envelope(audit_record: dict[str, Any]) -> dict[str, Any]:
    """Serialize support items 1-3 from an audit record into a JSON-safe envelope."""
    claim_id = str(audit_record.get("claim_id", ""))

    raw_deadline = audit_record.get("appeal_deadline") or {}
    appeal_deadline = AppealDeadlinePayload(
        appeal_deadline_iso=str(raw_deadline.get("appeal_deadline_iso", "")),
        appeal_days_remaining=int(raw_deadline.get("appeal_days_remaining", 0)),
        window_basis=str(raw_deadline.get("window_basis", "PLAN_EOC")),
    )

    raw_elig = audit_record.get("eligibility") or {}
    notice_days = raw_elig.get("notice_window_days")
    eligibility = DisputeEligibilityPayload(
        idr_eligible=bool(raw_elig.get("idr_eligible", False)),
        nsa_protected=bool(raw_elig.get("nsa_protected", False)),
        notice_window_days=int(notice_days) if notice_days is not None else None,
    )

    raw_codes = audit_record.get("reason_codes") or []
    reason_codes = [
        asdict(
            ReasonCodePayload(
                code=str(item.get("code", "")),
                system=str(item.get("system", "CARC")),
                summary=str(item.get("summary", "")),
                statute_ref=(str(item["statute_ref"]) if item.get("statute_ref") else None),
            )
        )
        for item in raw_codes
        if isinstance(item, dict)
    ]

    return {
        "schema_version": 1,
        "claim_id": claim_id,
        "appeal_deadline": asdict(appeal_deadline),
        "eligibility": asdict(eligibility),
        "reason_codes": reason_codes,
    }


def serialize_support_envelope_json(request_json: str) -> str:
    """Chaquopy entry point: accepts JSON request string, returns JSON envelope string."""
    req = json.loads(request_json) if request_json else {}
    record = req.get("audit_record") if isinstance(req, dict) else {}
    envelope = build_support_envelope(record if isinstance(record, dict) else {})
    return json.dumps(envelope, separators=(",", ":"), sort_keys=True)
