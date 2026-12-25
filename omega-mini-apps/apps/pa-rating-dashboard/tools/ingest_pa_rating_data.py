#!/usr/bin/env python3
"""Zero-dependency ETL to normalize Pennie SBE-PUF and PID rate-review CSVs.

NOTE (2026-12-16): PA_COUNTY_RA below was corrected to the canonical
RA1-RA9 membership from the dashboard brief (the pasted draft had most
counties mapped to the wrong rating area). Everything else follows the
supplied script: stdlib only, HTTPS-or-local inputs, symlink refusal,
atomic 0600 JSON output, non-zero exit when zero valid rows parse.
"""

from __future__ import annotations

import argparse
import contextlib
import csv
import hashlib
import io
import json
import os
import re
import stat
import sys
import tempfile
import urllib.error
import urllib.request
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path

QUANT_2 = Decimal("0.01")
QUANT_4 = Decimal("0.0001")

# Canonical 67 Pennsylvania counties (alphabetical odd FIPS 42001..42133) -> Rating Area
PA_COUNTY_RA: dict[str, tuple[str, str]] = {
    "42001": ("Adams", "RA7"),
    "42003": ("Allegheny", "RA4"),
    "42005": ("Armstrong", "RA4"),
    "42007": ("Beaver", "RA4"),
    "42009": ("Bedford", "RA5"),
    "42011": ("Berks", "RA7"),
    "42013": ("Blair", "RA5"),
    "42015": ("Bradford", "RA3"),
    "42017": ("Bucks", "RA8"),
    "42019": ("Butler", "RA4"),
    "42021": ("Cambria", "RA5"),
    "42023": ("Cameron", "RA2"),
    "42025": ("Carbon", "RA3"),
    "42027": ("Centre", "RA6"),
    "42029": ("Chester", "RA8"),
    "42031": ("Clarion", "RA1"),
    "42033": ("Clearfield", "RA5"),
    "42035": ("Clinton", "RA3"),
    "42037": ("Columbia", "RA6"),
    "42039": ("Crawford", "RA1"),
    "42041": ("Cumberland", "RA9"),
    "42043": ("Dauphin", "RA9"),
    "42045": ("Delaware", "RA8"),
    "42047": ("Elk", "RA2"),
    "42049": ("Erie", "RA1"),
    "42051": ("Fayette", "RA4"),
    "42053": ("Forest", "RA1"),
    "42055": ("Franklin", "RA9"),
    "42057": ("Fulton", "RA9"),
    "42059": ("Greene", "RA4"),
    "42061": ("Huntingdon", "RA5"),
    "42063": ("Indiana", "RA4"),
    "42065": ("Jefferson", "RA5"),
    "42067": ("Juniata", "RA9"),
    "42069": ("Lackawanna", "RA3"),
    "42071": ("Lancaster", "RA7"),
    "42073": ("Lawrence", "RA4"),
    "42075": ("Lebanon", "RA9"),
    "42077": ("Lehigh", "RA6"),
    "42079": ("Luzerne", "RA3"),
    "42081": ("Lycoming", "RA3"),
    "42083": ("McKean", "RA1"),
    "42085": ("Mercer", "RA1"),
    "42087": ("Mifflin", "RA6"),
    "42089": ("Monroe", "RA3"),
    "42091": ("Montgomery", "RA8"),
    "42093": ("Montour", "RA6"),
    "42095": ("Northampton", "RA6"),
    "42097": ("Northumberland", "RA6"),
    "42099": ("Perry", "RA9"),
    "42101": ("Philadelphia", "RA8"),
    "42103": ("Pike", "RA3"),
    "42105": ("Potter", "RA2"),
    "42107": ("Schuylkill", "RA6"),
    "42109": ("Snyder", "RA6"),
    "42111": ("Somerset", "RA5"),
    "42113": ("Sullivan", "RA3"),
    "42115": ("Susquehanna", "RA3"),
    "42117": ("Tioga", "RA3"),
    "42119": ("Union", "RA6"),
    "42121": ("Venango", "RA1"),
    "42123": ("Warren", "RA1"),
    "42125": ("Washington", "RA4"),
    "42127": ("Wayne", "RA3"),
    "42129": ("Westmoreland", "RA4"),
    "42131": ("Wyoming", "RA3"),
    "42133": ("York", "RA7"),
}

HIOS_ISSUER_RE = re.compile(r"\b(\d{5})\b")
HIOS_PLAN_RE = re.compile(r"\b(\d{5}[A-Z]{2}\d{7}|\d{14})\b")


@dataclass(frozen=True)
class NormalizedRow:
    county_fips: str
    county_name: str
    rating_area_id: str
    hios_issuer_id: str
    hios_plan_id: str | None
    metal_level: str | None
    silver_benchmark: Decimal | None
    rate_change_pct: Decimal | None
    enrollment: int | None
    provenance: str


def load_bytes(source: str, timeout: int = 30) -> bytes:
    """Read local file or fetch HTTPS URL without symlinks or insecure schemes."""
    if source.startswith(("https://", "http://")):
        if not source.startswith("https://"):
            raise ValueError(f"Refusing non-HTTPS URL: {source}")
        req = urllib.request.Request(
            source,
            headers={"User-Agent": "pa-rating-dashboard-ingest/1.0 (+stdlib)"},
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.URLError as exc:
            raise RuntimeError(f"Failed fetching {source}: {exc}") from exc

    path = Path(source)
    if path.is_symlink():
        raise ValueError(f"Refusing symlink input: {path}")
    return path.read_bytes()


def decode_csv_text(raw: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return raw.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ValueError("Unable to decode CSV payload with supported encodings")


def normalize_fips(val: str | None) -> str | None:
    if not val:
        return None
    digits = re.sub(r"\D", "", val.strip())
    if len(digits) == 4 and digits.startswith("2"):
        digits = "4" + digits
    if digits in PA_COUNTY_RA:
        return digits
    return None


def normalize_hios(row: dict[str, str]) -> tuple[str | None, str | None]:
    plan_id: str | None = None
    issuer_id: str | None = None
    for key, raw_val in row.items():
        if not raw_val:
            continue
        k = key.strip().lower()
        v = raw_val.strip().upper()
        if "plan" in k and "hios" in k:
            m = HIOS_PLAN_RE.search(v)
            if m:
                plan_id = m.group(1)
                issuer_id = plan_id[:5]
        elif "issuer" in k or "hios" in k:
            m_plan = HIOS_PLAN_RE.search(v)
            if m_plan and not plan_id:
                plan_id = m_plan.group(1)
                issuer_id = plan_id[:5]
            m_iss = HIOS_ISSUER_RE.search(v)
            if m_iss and not issuer_id:
                issuer_id = m_iss.group(1)
    if not issuer_id:
        joined = " ".join(v for v in row.values() if v).upper()
        m_plan = HIOS_PLAN_RE.search(joined)
        if m_plan:
            plan_id = m_plan.group(1)
            issuer_id = plan_id[:5]
        else:
            m_iss = HIOS_ISSUER_RE.search(joined)
            if m_iss:
                issuer_id = m_iss.group(1)
    return issuer_id, plan_id


def parse_decimal(raw: str | None, quant: Decimal) -> Decimal | None:
    if raw is None:
        return None
    cleaned = raw.strip().replace("$", "").replace("%", "").replace(",", "")
    if not cleaned or cleaned.upper() in {"NA", "N/A", "NULL", "NONE", "-"}:
        return None
    try:
        return Decimal(cleaned).quantize(quant, rounding=ROUND_HALF_UP)
    except InvalidOperation:
        return None


def parse_int(raw: str | None) -> int | None:
    if raw is None:
        return None
    cleaned = re.sub(r"[^\d-]", "", raw.strip())
    if not cleaned or cleaned in {"-"}:
        return None
    try:
        return int(cleaned)
    except ValueError:
        return None


def pick_field(row: dict[str, str], candidates: Iterable[str]) -> str | None:
    lowered = {k.strip().lower(): v for k, v in row.items()}
    for cand in candidates:
        if cand in lowered and lowered[cand] not in (None, ""):
            return lowered[cand]
    for key, val in lowered.items():
        if val and any(tok in key for tok in candidates):
            return val
    return None


def parse_records(raw_bytes: bytes, provenance: str) -> list[NormalizedRow]:
    text = decode_csv_text(raw_bytes)
    reader = csv.DictReader(io.StringIO(text))
    out: list[NormalizedRow] = []

    for row in reader:
        fips_raw = pick_field(
            row,
            (
                "county_fips",
                "fips_county_code",
                "state_county_fips",
                "fips",
                "county_code",
                "county",  # SBE Service Area PUF format: "CountyName - 42105"
            ),
        )
        fips = normalize_fips(fips_raw)
        if not fips:
            continue

        issuer_id, plan_id = normalize_hios(row)
        if not issuer_id:
            continue

        metal_raw = pick_field(row, ("metal_level", "metal", "plan_metal_level"))
        metal = metal_raw.strip().title() if metal_raw else None

        bench_raw = pick_field(
            row,
            (
                "silver_benchmark",
                "benchmark_premium",
                "second_lowest_silver",
                "silver_premium",
                "benchmark_rate",
                "premium",
            ),
        )
        rate_raw = pick_field(
            row,
            (
                "rate_change_pct",
                "rate_change",
                "average_rate_increase",
                "avg_rate_change",
                "requested_rate_change",
                "approved_rate_change",
            ),
        )
        enr_raw = pick_field(
            row,
            ("enrollment", "enrollees", "member_months", "covered_lives", "sample_enrollment"),
        )

        county_name, ra_id = PA_COUNTY_RA[fips]
        out.append(
            NormalizedRow(
                county_fips=fips,
                county_name=county_name,
                rating_area_id=ra_id,
                hios_issuer_id=issuer_id,
                hios_plan_id=plan_id,
                metal_level=metal,
                silver_benchmark=parse_decimal(bench_raw, QUANT_2),
                rate_change_pct=parse_decimal(rate_raw, QUANT_4),
                enrollment=parse_int(enr_raw),
                provenance=provenance,
            )
        )
    return out


def aggregate_dataset(rows: list[NormalizedRow]) -> dict:
    """Aggregate normalized records by (county_fips, hios_issuer_id) and rating area."""
    by_pair: dict[tuple[str, str], dict] = {}
    by_area_silver: dict[str, list[Decimal]] = defaultdict(list)
    by_area_enrollment: dict[str, int] = defaultdict(int)
    by_area_issuers: dict[str, set[str]] = defaultdict(set)

    for r in rows:
        key = (r.county_fips, r.hios_issuer_id)
        entry = by_pair.setdefault(
            key,
            {
                "county_fips": r.county_fips,
                "county_name": r.county_name,
                "rating_area_id": r.rating_area_id,
                "hios_issuer_id": r.hios_issuer_id,
                "hios_plan_ids": [],
                "silver_benchmarks": [],
                "rate_changes_pct": [],
                "enrollment_total": 0,
                "provenances": [],
            },
        )
        if r.hios_plan_id and r.hios_plan_id not in entry["hios_plan_ids"]:
            entry["hios_plan_ids"].append(r.hios_plan_id)
        if r.provenance not in entry["provenances"]:
            entry["provenances"].append(r.provenance)

        # Prefer Silver benchmark rows where present; otherwise collect available premiums
        if r.silver_benchmark is not None:
            if not r.metal_level or "silver" in r.metal_level.lower():
                entry["silver_benchmarks"].append(str(r.silver_benchmark))
                by_area_silver[r.rating_area_id].append(r.silver_benchmark)
        if r.rate_change_pct is not None:
            entry["rate_changes_pct"].append(str(r.rate_change_pct))
        if r.enrollment is not None:
            entry["enrollment_total"] += r.enrollment
            by_area_enrollment[r.rating_area_id] += r.enrollment
        by_area_issuers[r.rating_area_id].add(r.hios_issuer_id)

    records_out: list[dict] = []
    for (fips, issuer_id), item in sorted(by_pair.items()):
        benches = [Decimal(x) for x in item["silver_benchmarks"]]
        changes = [Decimal(x) for x in item["rate_changes_pct"]]
        avg_silver = (
            (sum(benches) / Decimal(len(benches))).quantize(QUANT_2, rounding=ROUND_HALF_UP)
            if benches
            else None
        )
        avg_change = (
            (sum(changes) / Decimal(len(changes))).quantize(QUANT_4, rounding=ROUND_HALF_UP)
            if changes
            else None
        )
        records_out.append(
            {
                "county_fips": fips,
                "county_name": item["county_name"],
                "rating_area_id": item["rating_area_id"],
                "hios_issuer_id": issuer_id,
                "hios_plan_ids": sorted(item["hios_plan_ids"]),
                "silver_benchmark": str(avg_silver) if avg_silver is not None else None,
                "rate_change_pct": str(avg_change) if avg_change is not None else None,
                "enrollment": item["enrollment_total"] if item["enrollment_total"] > 0 else None,
                "provenances": item["provenances"],
                "data_mode": "LIVE_INGESTED",
            }
        )

    area_summary: dict[str, dict] = {}
    for ra_num in range(1, 10):
        ra_id = f"RA{ra_num}"
        vals = by_area_silver.get(ra_id, [])
        avg_ra_silver = (
            (sum(vals) / Decimal(len(vals))).quantize(QUANT_2, rounding=ROUND_HALF_UP)
            if vals
            else None
        )
        area_summary[ra_id] = {
            "rating_area_id": ra_id,
            "active_hios_issuers": sorted(by_area_issuers.get(ra_id, set())),
            "avg_silver_benchmark": str(avg_ra_silver) if avg_ra_silver is not None else None,
            "total_enrollment": by_area_enrollment.get(ra_id, 0),
            "data_mode": "LIVE_INGESTED"
            if vals or by_area_enrollment.get(ra_id, 0)
            else "UNPOPULATED",
        }

    return {
        "generated_at_utc": datetime.now(UTC).isoformat(),
        "data_mode": "LIVE_INGESTED",
        "replaces_sample_seed": True,
        "county_hios_records": records_out,
        "by_rating_area": area_summary,
    }


def write_atomic_json(target_path: Path, payload: dict) -> str:
    """Write JSON atomically via mkstemp + fsync + 0600 chmod + os.replace."""
    parent = target_path.parent
    parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if target_path.is_symlink():
        raise ValueError(f"Refusing symlink target: {target_path}")

    encoded = (json.dumps(payload, indent=2, sort_keys=True) + "\n").encode("utf-8")
    digest = hashlib.sha256(encoded).hexdigest()

    fd, tmp_name = tempfile.mkstemp(prefix=".ingest_", suffix=".tmp", dir=str(parent))
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(encoded)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(tmp_name, stat.S_IRUSR | stat.S_IWUSR)
        os.replace(tmp_name, target_path)
    except Exception:
        with contextlib.suppress(OSError):
            os.unlink(tmp_name)
        raise

    return digest


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Ingest Pennie SBE-PUF and PID rate-review CSVs into normalized JSON."
    )
    parser.add_argument(
        "--pennie-sbe-puf",
        required=True,
        help="Path or https:// URL to Pennie SBE-PUF CSV",
    )
    parser.add_argument(
        "--pid-rate-review",
        required=True,
        help="Path or https:// URL to PID rate-review CSV",
    )
    parser.add_argument(
        "--out-file",
        default="apps/pa-rating-dashboard/data/live_rating_seed.json",
        help="Output JSON path (default: apps/pa-rating-dashboard/data/live_rating_seed.json)",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=30,
        help="HTTP request timeout in seconds (default: 30)",
    )
    args = parser.parse_args(argv)

    pennie_bytes = load_bytes(args.pennie_sbe_puf, timeout=args.timeout)
    pid_bytes = load_bytes(args.pid_rate_review, timeout=args.timeout)

    combined: list[NormalizedRow] = []
    combined.extend(parse_records(pennie_bytes, provenance="PENNIE_SBE_PUF"))
    combined.extend(parse_records(pid_bytes, provenance="PID_RATE_REVIEW"))

    if not combined:
        print("Error: 0 valid PA county_fips + HIOS rows parsed from inputs.", file=sys.stderr)
        return 2

    dataset = aggregate_dataset(combined)
    out_path = Path(args.out_file)
    sha256_hex = write_atomic_json(out_path, dataset)

    print(
        f"Wrote {len(dataset['county_hios_records'])} normalized (county_fips, hios_issuer_id) "
        f"records to {out_path} (sha256={sha256_hex})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
