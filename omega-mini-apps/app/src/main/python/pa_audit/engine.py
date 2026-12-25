"""Stdlib-only Keystone Health audit engine with real-world PA parameters.

All statutory thresholds are loaded from the bundled real-world dataset
``app/src/main/assets/real_world/pa_2027_program_parameters.json`` (with
embedded fallback values verified on 2026-12-25). No external dependencies;
safe for Chaquopy arm64-v8a packaging.
"""

from __future__ import annotations

import json
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

SCHEMA_VERSION = 1
SOL_STATUTE = "42 Pa.C.S. § 5525(a)"
SOL_LIMIT_YEARS = 4

_PARAMETERS_PATH = (
    Path(__file__).resolve().parents[2]
    / "assets"
    / "real_world"
    / "pa_2027_program_parameters.json"
)

# Verified fallback (source: data-pond/real-world/pa_2027_program_parameters.json, 2026-12-25)
_FALLBACK_PARAMETERS: dict[str, Any] = {
    "medicaid_work_engagement_hours_per_month": 80,
    "medicaid_work_income_alternative_usd_per_month": 580,
    "medicaid_hold_harmless_start": "2027-01-01",
    "medicaid_hold_harmless_end": "2027-06-30",
    "medicaid_work_enforcement_start": "2027-07-01",
    "medicaid_retroactive_months_expansion": 1,
    "medicaid_retroactive_months_other_federal": 2,
    "medicaid_retroactive_months_state_funded": 3,
    "pa_pid_external_review_months": 4,
    "pa_ma_chip_appeal_days_notice_date": 30,
    "pennie_eligibility_appeal_days": 90,
    "medicare_alj_amount_in_controversy_usd_2027": 200,
    "medicare_federal_court_amount_in_controversy_usd_2027": 2000,
}


def load_real_world_parameters() -> dict[str, Any]:
    """Return real-world parameter values from the bundled JSON asset, or verified fallback."""
    try:
        data = json.loads(_PARAMETERS_PATH.read_text(encoding="utf-8"))
        params = data.get("parameters", {})
        return {key: entry.get("value") for key, entry in params.items()}
    except (OSError, ValueError, AttributeError):
        return dict(_FALLBACK_PARAMETERS)


def compute_real_world_flags(request: dict[str, Any], today: date) -> dict[str, Any]:
    """Compute 2027 statutory flags from real-world sourced parameters."""
    p = load_real_world_parameters()
    application_date = str(request.get("application_date") or today.isoformat())
    hold_start = date.fromisoformat(str(p["medicaid_hold_harmless_start"]))
    hold_end = date.fromisoformat(str(p["medicaid_hold_harmless_end"]))
    enforce_start = date.fromisoformat(str(p["medicaid_work_enforcement_start"]))
    try:
        app_d = date.fromisoformat(application_date)
    except ValueError:
        app_d = today
    if app_d <= hold_end:
        phase = "HOLD_HARMLESS"
    elif app_d >= enforce_start:
        phase = "ENFORCEMENT"
    else:
        phase = "TRANSITION"
    return {
        "parameter_source": "data-pond/real-world/pa_2027_program_parameters.json",
        "verified_date": "2026-12-25",
        "work_engagement": {
            "hours_per_month": p["medicaid_work_engagement_hours_per_month"],
            "income_alternative_usd_per_month": p["medicaid_work_income_alternative_usd_per_month"],
            "phase": phase,
            "hold_harmless_end": p["medicaid_hold_harmless_end"],
            "enforcement_start": p["medicaid_work_enforcement_start"],
        },
        "retroactive_months": (
            p["medicaid_retroactive_months_expansion"] if app_d >= hold_start else 3
        ),
        "appeal_clocks_days": {
            "pa_ma_chip_notice_date": p["pa_ma_chip_appeal_days_notice_date"],
            "pennie_final_determination_date": p["pennie_eligibility_appeal_days"],
            "pid_external_review_months": p["pa_pid_external_review_months"],
        },
        "medicare_aic_usd_2027": {
            "alj": p["medicare_alj_amount_in_controversy_usd_2027"],
            "federal_court": p["medicare_federal_court_amount_in_controversy_usd_2027"],
        },
    }


def evaluate_audit_json(request_json: str) -> str:
    """Chaquopy entry point: JSON request string -> deterministic JSON audit bundle."""
    claim_id = "unknown"
    try:
        req: dict[str, Any] = json.loads(request_json)
        claim_id = str(req.get("claim_id") or "unknown")
        if req.get("schema_version") != SCHEMA_VERSION:
            return _error_payload(claim_id, "SCHEMA_MISMATCH", "Unsupported request schema_version")

        service_date = date.fromisoformat(str(req["service_date"]))
        deadline_date = date(
            service_date.year + SOL_LIMIT_YEARS, service_date.month, service_date.day
        )
        days_remaining = (deadline_date - date.today()).days

        payload = {
            "schema_version": SCHEMA_VERSION,
            "claim_id": claim_id,
            "generated_at_utc": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "status": "ok",
            "sol": {
                "statute": SOL_STATUTE,
                "service_date": service_date.isoformat(),
                "deadline_date": deadline_date.isoformat(),
                "days_remaining": days_remaining,
                "urgency": "critical" if days_remaining <= 90 else "normal",
            },
            "findings": [],
            "real_world_flags": compute_real_world_flags(req, date.today()),
            "error": None,
        }
        return json.dumps(payload, separators=(",", ":"))
    except Exception as exc:  # noqa: BLE001
        return _error_payload(claim_id, "AUDIT_FAILURE", type(exc).__name__)


def _error_payload(claim_id: str, code: str, message: str) -> str:
    return json.dumps(
        {
            "schema_version": SCHEMA_VERSION,
            "claim_id": claim_id,
            "generated_at_utc": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "status": "error",
            "sol": None,
            "findings": [],
            "error": {"code": code, "message": message},
        },
        separators=(",", ":"),
    )
