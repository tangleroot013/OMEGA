from __future__ import annotations

import copy
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import validate_pa_health_snapshots as v  # noqa: E402

SCHEMA = json.loads(v.SCHEMA_PATH.read_text(encoding="utf-8"))
BASE = json.loads((ROOT / "snapshots" / "ma-2027-work-engagement.json").read_text(encoding="utf-8"))


def test_shipped_snapshots_pass_schema_and_semantics() -> None:
    errors = v.validate_dir(ROOT / "snapshots", date(2026, 12, 25))
    assert not errors, "\n".join(errors)
    assert len(list((ROOT / "snapshots").glob("*.json"))) == 9


def test_schema_enforces_required_const_and_conditional_rules() -> None:
    bad = copy.deepcopy(BASE)
    del bad["effective_date"]
    assert any(
        "missing required property 'effective_date'" in e
        for e in v.check_schema(bad, SCHEMA, SCHEMA)
    )

    bad = copy.deepcopy(BASE)
    bad["schema_version"] = "9.9.9"
    assert any("const" in e for e in v.check_schema(bad, SCHEMA, SCHEMA))

    bad = copy.deepcopy(BASE)
    del bad["enforcement_start_date"]
    assert any(
        "missing required property 'enforcement_start_date'" in e
        for e in v.check_schema(bad, SCHEMA, SCHEMA)
    )

    bad = copy.deepcopy(BASE)
    bad["source_urls"][0]["url"] = "http://insecure.example"
    assert any("pattern" in e for e in v.check_schema(bad, SCHEMA, SCHEMA))


def test_semantic_date_ordering_and_hold_harmless_integrity() -> None:
    bad = copy.deepcopy(BASE)
    bad["expiration_date"] = "2027-07-15"  # must be < enforcement_start_date
    errs = v.semantic_checks(bad, date(2026, 12, 25))
    assert any("expiration_date < enforcement_start_date" in e for e in errs)

    bad = copy.deepcopy(BASE)
    bad["verified_date"] = "2025-01-01"
    bad["status"] = "ACTIVE"
    errs = v.semantic_checks(bad, date(2026, 12, 25))
    assert any("older than 180 days" in e for e in errs)


def test_semantic_authority_gate_and_domain_allowlist() -> None:
    bad = copy.deepcopy(BASE)
    bad["source_urls"] = [
        {
            "url": "https://example.org/blog",
            "source_type": "SECONDARY_ANALYSIS",
            "publisher": "Blog",
            "retrieved_at": "2026-12-25",
        }
    ]
    errs = v.semantic_checks(bad, date(2026, 12, 25))
    assert any("primary source_type is required" in e for e in errs)

    bad = copy.deepcopy(BASE)
    bad["source_urls"].append(
        {
            "url": "https://not-official.example/statute",
            "source_type": "PRIMARY_STATUTE",
            "publisher": "Unofficial",
            "retrieved_at": "2026-12-25",
        }
    )
    errs = v.semantic_checks(bad, date(2026, 12, 25))
    assert any("official domain allowlist" in e for e in errs)


def test_program_specific_guardrails() -> None:
    bad = copy.deepcopy(BASE)
    bad["parameters"]["retroactive_months_expansion"] = 3
    assert any(
        "retroactive windows must be 1 month" in e
        for e in v.semantic_checks(bad, date(2026, 12, 25))
    )

    bad = copy.deepcopy(BASE)
    bad["authority_citation"] = "45 CFR § 155.1025 (external review)"
    assert any(
        "unpinned statutory shorthand" in e for e in v.semantic_checks(bad, date(2026, 12, 25))
    )

    chip = json.loads(
        (ROOT / "snapshots" / "chip-2027-eligibility-and-rates.json").read_text(encoding="utf-8")
    )
    bad = copy.deepcopy(chip)
    bad["parameters"]["carrier_rate_effective_date"] = bad["parameters"]["fpig_effective_date"]
    assert any(
        "must not mix FPIG income-threshold date" in e
        for e in v.semantic_checks(bad, date(2026, 12, 25))
    )

    medicare = json.loads(
        (ROOT / "snapshots" / "medicare-2027-aic-thresholds.json").read_text(encoding="utf-8")
    )
    bad = copy.deepcopy(medicare)
    bad["authority_citation"] = "CMS CY 2027 Final Rule"
    assert any("rulemaking docket ID" in e for e in v.semantic_checks(bad, date(2026, 12, 25)))

    ma_appeal = json.loads(
        (ROOT / "snapshots" / "ma-2027-appeal-clocks.json").read_text(encoding="utf-8")
    )
    bad = copy.deepcopy(ma_appeal)
    bad["escalation_venue"]["excludes_pid_external_review"] = False
    assert any(
        "excludes_pid_external_review must be true" in e
        for e in v.semantic_checks(bad, date(2026, 12, 25))
    )

    bad = copy.deepcopy(medicare)
    bad["escalation_venue"]["stages"][1]["amount_in_controversy_usd"] = 1960
    assert any(
        "requires amount_in_controversy_usd >= 2000" in e
        for e in v.semantic_checks(bad, date(2026, 12, 25))
    )


def test_canonical_atomic_write_is_sorted_and_0600(tmp_path: Path) -> None:
    target = tmp_path / "canonical.json"
    v.write_canonical_atomic(target, {"z": 1, "a": 2})
    text = target.read_text(encoding="utf-8")
    assert text == '{\n  "a": 2,\n  "z": 1\n}\n'
    assert (target.stat().st_mode & 0o777) == 0o600
