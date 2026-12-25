#!/usr/bin/env python3
"""Chaos/fuzz checks for ingest + dark-pattern guard (stdlib only, seeded).

Asserts malformed input degrades into skips/loud hits, never crashes,
hangs, or writes partial output. Run: python3 chaos_test_guard_ingest.py
"""

from __future__ import annotations

import random
import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import ingest_pa_rating_data as ing
from dark_pattern_guard import ClaimRecord, DarkPatternLedger


def make_csv(header: str, rows: list[str]) -> bytes:
    return ("\n".join([header, *rows]) + "\n").encode("utf-8")


def test_ingest_chaos() -> None:
    hdr = "county_fips,hios_plan_id,metal_level,silver_benchmark,rate_change_pct,enrollment"
    cases = {
        "empty_file": b"",
        "header_only": (hdr + "\n").encode(),
        "bad_fips_and_missing_hios": make_csv(
            hdr,
            [
                "99999,12345AB0000001,Silver,100.00,1.0,10",
                "42077,,Silver,100.00,1.0,10",
                ",,,,,",
            ],
        ),
        "garbage_amounts": make_csv(
            hdr,
            [
                "42077,12345AB0000001,Silver,not-a-number,%%% ,abc",
                '42001,67890CD0000002,Silver,$1,234.56,"1,000"',
            ],
        ),
        "quoted_commas_and_bom": b"\xef\xbb\xbf"
        + make_csv(
            hdr,
            [
                '"42077","12345AB0000001","Silver","$512.34","8.25%","1,200"',
            ],
        ),
        "cp1252_bytes": "county_fips,hios_plan_id,metal_level,silver_benchmark,enrollment\n42077,12345AB0000001,Silver,512.34,50\n".encode(
            "cp1252"
        ),
        "huge_field": make_csv(
            hdr,
            [
                "42077,12345AB0000001,Silver," + ("9" * 5000) + ",1.0,10",
            ],
        ),
        "dup_rows": make_csv(
            hdr,
            [
                "42077,12345AB0000001,Silver,500.00,5.0,100",
                "42077,12345AB0000001,Silver,500.00,5.0,100",
            ],
        ),
        "negative_and_zero": make_csv(
            hdr,
            [
                "42077,12345AB0000001,Silver,-50.00,-1.5,-5",
            ],
        ),
    }
    for name, payload in cases.items():
        try:
            rows = ing.parse_records(payload, provenance="CHAOS")
        except Exception as exc:  # only decode errors may escape, and none expected here
            raise AssertionError(f"{name}: unexpected {type(exc).__name__}: {exc}") from exc
        for r in rows:
            assert r.county_fips in ing.PA_COUNTY_RA, (name, r)
            assert len(r.hios_issuer_id) == 5, (name, r)
        print(f"  ingest[{name}] -> {len(rows)} valid row(s)")

    # duplicate rows aggregate into one pair record
    dup = ing.aggregate_dataset(ing.parse_records(cases["dup_rows"], "CHAOS"))
    assert len(dup["county_hios_records"]) == 1
    assert dup["county_hios_records"][0]["enrollment"] == 200
    print("  ingest[dup_rows] aggregated enrollment=200 (pair dedupe ok)")


def test_guard_chaos() -> None:
    rnd = random.Random(42)
    alerts: list[str] = []
    ledger = DarkPatternLedger(":memory:", alert_sink=alerts.append)
    insurers = ["Keystone Shield Health", "", "X" * 300, "Ünïcödé Insurer", "A|B"]
    codes = ["99214", "", "Z" * 500, "27447", "00000"]
    reasons = [
        "",
        "OTHER",
        "N/A",
        "x" * 9000,
        "Medical necessity documentation missing",
        "SEE NOTES",
    ]
    carc_opts = ["", "CARC-50", "OA-23", "garbage!!", "C" * 100]
    total_hits = 0
    for i in range(300):
        rec = ClaimRecord(
            claim_id=f"CHAOS-{i}",
            insurer_name=rnd.choice(insurers),
            service_date=rnd.choice(["2026-04-15", "2026-13-40", "not-a-date", "2024-01-01", ""]),
            medical_code=rnd.choice(codes),
            billed_amount=Decimal(rnd.choice(["0", "100.00", "999999.99", "-5.00", "250.00"])),
            allowed_amount=Decimal(rnd.choice(["0", "80.00", "100.00"])),
            paid_amount=Decimal(rnd.choice(["0", "50.00", "999.00"])),
            denial_reason=rnd.choice(reasons),
            carc_code=rnd.choice(carc_opts),
            raw_narrative=rnd.choice(["", "(" * 20000, "EXPIRED claim", "y" * 5000]),
        )
        hits = ledger.audit_claim(rec)
        total_hits += len(hits)
        assert isinstance(hits, list)
    totals = ledger.total_redos_and_carc_prevalence()
    assert totals["total_hits"] == total_hits, (totals, total_hits)
    assert len(alerts) == total_hits, "every hit must emit exactly one loud alert"
    assert totals["total_hits"] > 0
    print(
        f"  guard fuzz: 300 records -> {total_hits} loud hits, parity alerts==hits OK, totals={totals}"
    )


if __name__ == "__main__":
    test_ingest_chaos()
    test_guard_chaos()
    print("CHAOS PASS: ingest + guard degrade loudly, never crash/hang/partial-write")
