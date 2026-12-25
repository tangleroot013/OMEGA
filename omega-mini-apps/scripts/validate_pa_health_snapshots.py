#!/usr/bin/env python3
"""Structural + semantic validator for PA public health 2027 snapshot records.

Zero external dependencies. Validates against schemas/pa_health_snapshot.schema.json
(Draft 2020-12 subset) and the program-specific 2027 semantic rules.
"""

from __future__ import annotations

import argparse
import contextlib
import json
import os
import re
import sys
import tempfile
from datetime import date, datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SCHEMA_PATH = ROOT / "schemas" / "pa_health_snapshot.schema.json"
SNAPSHOTS_DIR = ROOT / "snapshots"

PRIMARY_TYPES = {
    "PRIMARY_STATUTE",
    "FEDERAL_REGULATION",
    "STATE_AGENCY",
    "EXCHANGE_AUTHORITY",
}
OFFICIAL_HOST_SUFFIXES = (
    ".gov",
    ".pa.us",
    ".palegis.us",
    "pennie.com",
    "agency.pennie.com",
)
FORBIDDEN_EXTERNAL_REVIEW_CITATION = "45 CFR § 155.1025"


def _resolve_ref(ref: str, schema: dict[str, Any]) -> dict[str, Any]:
    if not ref.startswith("#/"):
        raise ValueError(f"Unsupported $ref: {ref}")
    node: Any = schema
    for part in ref[2:].split("/"):
        node = node[part]
    return node


def _type_matches(value: Any, expected: str) -> bool:
    return {
        "object": lambda v: isinstance(v, dict),
        "array": lambda v: isinstance(v, list),
        "string": lambda v: isinstance(v, str),
        "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
        "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
        "boolean": lambda v: isinstance(v, bool),
        "null": lambda v: v is None,
    }[expected](value)


def check_schema(
    instance: Any, schema: dict[str, Any], root: dict[str, Any], path: str = "$"
) -> list[str]:
    """Minimal deterministic Draft 2020-12 subset validator."""
    errors: list[str] = []
    if "$ref" in schema:
        return check_schema(instance, _resolve_ref(schema["$ref"], root), root, path)

    if "type" in schema:
        types = schema["type"] if isinstance(schema["type"], list) else [schema["type"]]
        if not any(_type_matches(instance, t) for t in types):
            errors.append(f"{path}: expected type {types}, got {type(instance).__name__}")
            return errors

    if "const" in schema and instance != schema["const"]:
        errors.append(f"{path}: expected const {schema['const']!r}, got {instance!r}")
    if "enum" in schema and instance not in schema["enum"]:
        errors.append(f"{path}: {instance!r} not in enum {schema['enum']!r}")

    if isinstance(instance, str):
        if "minLength" in schema and len(instance) < schema["minLength"]:
            errors.append(f"{path}: shorter than minLength {schema['minLength']}")
        if "maxLength" in schema and len(instance) > schema["maxLength"]:
            errors.append(f"{path}: longer than maxLength {schema['maxLength']}")
        if "pattern" in schema and not re.search(schema["pattern"], instance):
            errors.append(f"{path}: does not match pattern {schema['pattern']}")
        if schema.get("format") == "date":
            try:
                datetime.strptime(instance, "%Y-%m-%d")
                if date.fromisoformat(instance).isoformat() != instance:
                    errors.append(f"{path}: non-canonical ISO date {instance!r}")
            except ValueError:
                errors.append(f"{path}: invalid ISO date {instance!r}")
        if schema.get("format") == "uri" and not re.match(r"^https?://\S+$", instance):
            errors.append(f"{path}: invalid URI {instance!r}")

    if isinstance(instance, (int, float)) and not isinstance(instance, bool):
        if "minimum" in schema and instance < schema["minimum"]:
            errors.append(f"{path}: below minimum {schema['minimum']}")

    if isinstance(instance, dict):
        props = schema.get("properties", {})
        for req in schema.get("required", []):
            if req not in instance:
                errors.append(f"{path}: missing required property {req!r}")
        if schema.get("additionalProperties") is False:
            extra = set(instance) - set(props)
            if extra:
                errors.append(f"{path}: unexpected properties {sorted(extra)}")
        for key, val in instance.items():
            if key in props:
                errors.extend(check_schema(val, props[key], root, f"{path}.{key}"))

    if isinstance(instance, list):
        if "minItems" in schema and len(instance) < schema["minItems"]:
            errors.append(f"{path}: fewer than minItems {schema['minItems']}")
        if schema.get("uniqueItems") and len(instance) != len(
            {json.dumps(x, sort_keys=True) for x in instance}
        ):
            errors.append(f"{path}: duplicate items")
        item_schema = schema.get("items")
        if item_schema:
            for i, item in enumerate(instance):
                errors.extend(check_schema(item, item_schema, root, f"{path}[{i}]"))

    for sub in schema.get("allOf", []):
        errors.extend(check_schema(instance, sub, root, path))

    if "if" in schema:
        cond_errors = check_schema(instance, schema["if"], root, path)
        branch = schema.get("then") if not cond_errors else schema.get("else")
        if branch:
            errors.extend(check_schema(instance, branch, root, path))
    return errors


def _official_host(url: str) -> bool:
    host = url.split("://", 1)[1].split("/", 1)[0].lower()
    return any(host == suffix or host.endswith(suffix) for suffix in OFFICIAL_HOST_SUFFIXES)


def semantic_checks(rec: dict[str, Any], today: date) -> list[str]:
    """Program-specific semantic and provenance guardrails."""
    errors: list[str] = []
    sid = rec.get("snapshot_id", "<unknown>")
    eff = rec.get("effective_date")
    enf = rec.get("enforcement_start_date")
    exp = rec.get("expiration_date")
    ver = rec.get("verified_date")
    status = rec.get("status")
    program = rec.get("program")
    layer = rec.get("rule_layer")
    params = rec.get("parameters", {})

    def err(msg: str) -> None:
        errors.append(f"{sid}: {msg}")

    def d(s: str | None) -> date | None:
        return date.fromisoformat(s) if s else None

    eff_d, enf_d, exp_d, ver_d = d(eff), d(enf), d(exp), d(ver)

    # Date ordering & hold-harmless integrity
    if eff_d and enf_d and eff_d > enf_d:
        err("effective_date must be <= enforcement_start_date")
    if eff_d and exp_d and eff_d > exp_d:
        err("effective_date must be <= expiration_date")
    if status == "HOLD_HARMLESS" and not (exp_d and enf_d and exp_d < enf_d):
        err("HOLD_HARMLESS requires expiration_date < enforcement_start_date")
    if status in {"ACTIVE", "FINALIZED"} and ver_d and (today - ver_d).days > 180:
        err("ACTIVE/FINALIZED record verified_date is older than 180 days")

    # Primary-source authority gate
    urls = rec.get("source_urls", [])
    if not any(u.get("source_type") in PRIMARY_TYPES for u in urls):
        err("at least one primary source_type is required")
    for u in urls:
        url = u.get("url", "")
        if not url.startswith("https://"):
            err(f"non-https source URL: {url}")
        if u.get("source_type") in PRIMARY_TYPES and not _official_host(url):
            err(f"primary source URL outside official domain allowlist: {url}")

    # Program guardrails
    if FORBIDDEN_EXTERNAL_REVIEW_CITATION in rec.get("authority_citation", ""):
        err("unpinned statutory shorthand 45 CFR § 155.1025 for external review")

    if program == "MEDICAID_MA":
        if eff_d and eff_d >= date(2027, 1, 1) and "retroactive_months_expansion" in params:
            if (
                params["retroactive_months_expansion"] != 1
                or params.get("retroactive_months_other") != 2
            ):
                err("post-2027 MA retroactive windows must be 1 month expansion / 2 months other")

    if program == "PENNIE":
        blob = json.dumps(rec, ensure_ascii=True)
        if FORBIDDEN_EXTERNAL_REVIEW_CITATION in blob:
            err(
                "PENNIE record cites 45 CFR § 155.1025 for external review; use 45 CFR § 147.136 or 40 P.S. § 991.2164e"
            )

    if program == "CHIP":
        fpig = params.get("fpig_effective_date")
        carrier = params.get("carrier_rate_effective_date")
        if fpig and carrier and fpig == carrier:
            err("CHIP must not mix FPIG income-threshold date with carrier premium rate date")

    if program == "MEDICARE" and layer == "MUTABLE_THRESHOLD":
        cite = rec.get("authority_citation", "")
        if not re.search(r"CMS-4\d{3}-F\d", cite):
            err(
                "MEDICARE MUTABLE_THRESHOLD requires rulemaking docket ID (e.g., CMS-4208-F3 / CMS-4212-F)"
            )

    # Appeal clock consistency
    ad = rec.get("appeal_deadlines")
    if ad:
        for key in (
            "eligibility_appeal",
            "aid_paid_pending",
            "internal_plan_appeal",
            "external_review",
        ):
            rule = ad.get(key, {})
            if rule.get("clock_basis") == "RECEIPT_DATE_PRESUMED_5D":
                off = rule.get("presumed_receipt_offset_days")
                if off is None or off < 1:
                    err(
                        f"appeal_deadlines.{key}: RECEIPT_DATE_PRESUMED_5D requires presumed_receipt_offset_days >= 1"
                    )

    # Program venue guard & Medicare AIC check
    ev = rec.get("escalation_venue")
    if ev:
        if (
            program in {"MEDICAID_MA", "CHIP"}
            and ev.get("excludes_pid_external_review") is not True
        ):
            err("escalation_venue.excludes_pid_external_review must be true for MEDICAID_MA/CHIP")
        for stage in ev.get("stages", []):
            if program == "MEDICARE" and stage.get("venue_type") in {
                "OMHA_ALJ",
                "FEDERAL_DISTRICT_COURT",
            }:
                aic = stage.get("amount_in_controversy_usd")
                year = eff_d.year if eff_d else today.year
                required = (
                    200 if stage["venue_type"] == "OMHA_ALJ" else (2000 if year >= 2027 else 1960)
                )
                if aic is None or float(aic) < required:
                    err(
                        f"Medicare {stage['venue_type']} requires amount_in_controversy_usd >= {required} for {year}"
                    )
    return errors


def write_canonical_atomic(path: Path, record: dict[str, Any]) -> None:
    """Serialize canonical JSON (sort_keys=True, indent=2) atomically with 0600."""
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".snapshot_tmp_", dir=str(path.parent))
    try:
        os.fchmod(fd, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(json.dumps(record, sort_keys=True, indent=2, ensure_ascii=True) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_name, path)
        path.chmod(0o600)
    except Exception:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise


def validate_dir(snapshots_dir: Path, today: date) -> list[str]:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    files = sorted(snapshots_dir.glob("*.json"))
    if not files:
        return [f"No snapshot JSON files found in {snapshots_dir}"]
    errors: list[str] = []
    seen_ids: dict[str, str] = {}
    for path in files:
        try:
            rec = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            errors.append(f"{path.name}: invalid JSON: {exc}")
            continue
        errors.extend(f"{path.name}: {e}" for e in check_schema(rec, schema, schema))
        errors.extend(semantic_checks(rec, today))
        sid = rec.get("snapshot_id")
        if isinstance(sid, str):
            if sid in seen_ids:
                errors.append(
                    f"{path.name}: duplicate snapshot_id {sid!r} (also in {seen_ids[sid]})"
                )
            seen_ids[sid] = path.name
    return errors


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Validate PA public health 2027 snapshots")
    parser.add_argument("directory", nargs="?", default=str(SNAPSHOTS_DIR))
    parser.add_argument(
        "--today", default=None, help="Override run date (YYYY-MM-DD) for freshness checks"
    )
    args = parser.parse_args(argv[1:])
    today = date.fromisoformat(args.today) if args.today else date.today()
    errors = validate_dir(Path(args.directory), today)
    if errors:
        print("FAIL: PA health snapshot validation", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1
    count = len(list(Path(args.directory).glob("*.json")))
    print(
        f"PASS: {count} PA health snapshots validated (schema + semantic rules, run date {today.isoformat()})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
