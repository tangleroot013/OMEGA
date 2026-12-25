#!/usr/bin/env python3
"""Build real-world sourced datasets and fold them into the Keystone Health app assets.

Sources are official primary datasets already verified in this repository:
  - PA Insurance Department PY2027 ACA individual-market rate filings (31 carriers)
  - CMS SBE/URRT PUF derived 67-county / 9-rating-area / HIOS issuer seed
  - PA DHS, CMS, IRS, Pennie/PHIEA, PA Code & eCFR 2027 program parameters

Outputs canonical 0600 JSON into data-pond/real-world/, a LC_ALL=C sorted
REAL_WORLD.sha256 manifest, and byte-identical copies under app/src/main/assets/real_world/.
"""

from __future__ import annotations

import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
POND = ROOT / "data-pond" / "real-world"
ASSETS = ROOT / "app" / "src" / "main" / "assets" / "real_world"
VERIFIED = "2026-12-25"


def atomic_write(path: Path, payload: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(payload, encoding="utf-8")
    path.chmod(0o600)


def canonical_json(obj: object) -> str:
    return json.dumps(obj, sort_keys=True, indent=2, ensure_ascii=True) + "\n"


def _src(source_id: str, url: str, publisher: str) -> dict:
    return {
        "data_pond_source_id": source_id,
        "url": url,
        "publisher": publisher,
        "verified_date": VERIFIED,
    }


def build_py2027_rate_filings() -> dict:
    csv_path = ROOT / "apps" / "pa-rating-dashboard" / "tools" / "pid_py2027_table.csv"
    pid_base = "https://www.pa.gov"
    with csv_path.open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    filings = []
    for row in rows:
        filings.append(
            {
                "company": row["company"],
                "tracking_no": row["tracking_no"],
                "on_pennie": row["on_pennie"] == "Yes",
                "requested_pct": row["requested_pct"],
                "approved_pct": row["approved_pct"],
                "market_share_2026_pct": row["market_share_2026_pct"],
                "delta_pp": row["delta_pp"],
                "market": row["market"],
                "summary_pdf_url": (pid_base + row["summary_pdf"]) if row["summary_pdf"] else None,
                "decision_pdf_url": (pid_base + row["decision_pdf"])
                if row["decision_pdf"]
                else None,
                "coverage_url": row["coverage_url"] or None,
            }
        )
    return {
        "dataset_id": "pa-py2027-pid-rate-filings",
        "title": "Pennsylvania PY2027 ACA Individual-Market Rate Filings (PA Insurance Department)",
        "plan_year": 2027,
        "record_count": len(filings),
        "data_kind": "REAL_WORLD_OFFICIAL_FILINGS",
        "provenance": _src(
            "PS-033",
            "https://www.pa.gov/agencies/insurance/posted-filings-reports-company-orders/posted-product-and-rate-filings/aca-health-rate-filings",
            "Pennsylvania Insurance Department (PID)",
        ),
        "derived_from": "apps/pa-rating-dashboard/tools/pid_py2027_table.csv",
        "field_notes": {
            "requested_pct": "Carrier-requested average rate change percent",
            "approved_pct": "PID-approved average rate change percent",
            "delta_pp": "approved_pct minus requested_pct (percentage points)",
            "market_share_2026_pct": "2026 individual-market share percent",
        },
        "filings": filings,
    }


def build_rating_areas() -> dict:
    seed_path = ROOT / "apps" / "pa-rating-dashboard" / "data" / "live_rating_seed.json"
    seed = json.loads(seed_path.read_text(encoding="utf-8"))
    by_area = seed.get("by_rating_area", {})
    records = seed.get("county_hios_records", [])
    counties = {r["county_fips"] for r in records if "county_fips" in r}
    return {
        "dataset_id": "pa-rating-areas-counties-hios",
        "title": "Pennsylvania ACA Rating Areas (RA1-RA9), 67 Counties and Active HIOS Issuers",
        "data_kind": "REAL_WORLD_OFFICIAL_INDEX",
        "data_mode": seed.get("data_mode"),
        "rating_area_count": len(by_area),
        "county_count": len(counties),
        "record_count": len(records),
        "provenance": _src(
            "PS-033",
            "https://www.pa.gov/agencies/insurance/posted-filings-reports-company-orders/posted-product-and-rate-filings/aca-health-rate-filings",
            "Pennsylvania Insurance Department (PID) / CMS SBE PUF 2026 + URRT PUF 2027",
        ),
        "derived_from": "apps/pa-rating-dashboard/data/live_rating_seed.json",
        "enrichment_note": seed.get("enrichment_note"),
        "data_mode_note": "County FIPS, county names, HIOS issuer IDs, rating areas, and silver benchmarks are real ingested PUF/PID values; enrollment fields are null where unpublished.",
        "by_rating_area": by_area,
        "county_hios_records": records,
    }


def build_program_parameters() -> dict:
    return {
        "dataset_id": "pa-2027-program-parameters",
        "title": "Real-World Pennsylvania Public Health Program Parameters (2026-2027)",
        "verified_date": VERIFIED,
        "data_kind": "REAL_WORLD_PRIMARY_AUTHORITY_PARAMETERS",
        "parameters": {
            "medicaid_expansion_fpl_pct": {
                "value": 138,
                "unit": "percent_FPL",
                "effective_date": "2026-01-13",
                "source": _src(
                    "PS-012", "https://www.healthchoices.pa.gov", "PA DHS / HealthChoices"
                ),
            },
            "medicaid_expansion_annual_income_limits_usd": {
                "values_by_household_size": {
                    "1": 22025,
                    "2": 29864,
                    "3": 37702,
                    "4": 45540,
                    "5": 53379,
                    "6": 61217,
                    "7": 69056,
                    "8": 76894,
                },
                "effective_date": "2026-01-13",
                "source": _src(
                    "PS-012", "https://www.healthchoices.pa.gov", "PA DHS / HealthChoices"
                ),
            },
            "medicaid_work_engagement_hours_per_month": {
                "value": 80,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-001",
                    "https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-changes",
                    "PA DHS",
                ),
            },
            "medicaid_work_income_alternative_usd_per_month": {
                "value": 580,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-001",
                    "https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-changes",
                    "PA DHS",
                ),
            },
            "medicaid_hold_harmless_start": {
                "value": "2027-01-01",
                "source": _src(
                    "PS-003",
                    "https://www.pa.gov/agencies/dhs/newsroom/shapiro-admin-opt-in-to-six-month-hold-harmless-to-help-medicaid",
                    "PA DHS",
                ),
            },
            "medicaid_hold_harmless_end": {
                "value": "2027-06-30",
                "source": _src(
                    "PS-003",
                    "https://www.pa.gov/agencies/dhs/newsroom/shapiro-admin-opt-in-to-six-month-hold-harmless-to-help-medicaid",
                    "PA DHS",
                ),
            },
            "medicaid_work_enforcement_start": {
                "value": "2027-07-01",
                "source": _src(
                    "PS-003",
                    "https://www.pa.gov/agencies/dhs/newsroom/shapiro-admin-opt-in-to-six-month-hold-harmless-to-help-medicaid",
                    "PA DHS",
                ),
            },
            "medicaid_renewal_cycle_months_expansion": {
                "value": 6,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-001",
                    "https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-changes",
                    "PA DHS",
                ),
            },
            "medicaid_retroactive_months_expansion": {
                "value": 1,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-010",
                    "https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/documents/forms-and-pubs-omap/mab2026100101.pdf",
                    "PA DHS",
                ),
            },
            "medicaid_retroactive_months_other_federal": {
                "value": 2,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-010",
                    "https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/documents/forms-and-pubs-omap/mab2026100101.pdf",
                    "PA DHS",
                ),
            },
            "medicaid_retroactive_months_state_funded": {
                "value": 3,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-010",
                    "https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/documents/forms-and-pubs-omap/mab2026100101.pdf",
                    "PA DHS",
                ),
            },
            "pa_dhs_text_short_code": {
                "value": "69217",
                "source": _src(
                    "PS-005",
                    "https://www.pa.gov/agencies/dhs/newsroom/helping-pennsylvanians-prepare-for-major-federal-changes-to-medi",
                    "PA DHS",
                ),
            },
            "pa_dhs_automated_call_number": {
                "value": "1-877-839-4782",
                "source": _src(
                    "PS-005",
                    "https://www.pa.gov/agencies/dhs/newsroom/helping-pennsylvanians-prepare-for-major-federal-changes-to-medi",
                    "PA DHS",
                ),
            },
            "pennie_oep_2027_start": {
                "value": "2026-11-01",
                "source": _src(
                    "PS-014",
                    "https://agency.pennie.com/pennies-open-enrollment-deadline-has-been-extended-for-2027-coverage-until-december-22",
                    "PHIEA",
                ),
            },
            "pennie_oep_2027_end": {
                "value": "2027-01-15",
                "source": _src(
                    "PS-017",
                    "https://www.phlp.org/en/news/pennie-open-enrollment-what-s-changing-for-2027-coverage",
                    "Pennsylvania Health Law Project (secondary cross-check)",
                ),
            },
            "pennie_jan1_2027_start_cutoff_extended": {
                "value": "2026-12-22",
                "source": _src(
                    "PS-014",
                    "https://agency.pennie.com/pennies-open-enrollment-deadline-has-been-extended-for-2027-coverage-until-december-22",
                    "PHIEA",
                ),
            },
            "pennie_aptc_eligible_non_citizen_groups_2027": {
                "value": ["lawful_permanent_residents", "cuban_haitian_entrants", "cofa_migrants"],
                "effective_date": "2027-01-01",
                "source": _src("PS-012", "https://pennie.com/whatsnew", "Pennie"),
            },
            "irs_aptc_repayment_cap_repealed_tax_year": {
                "value": 2026,
                "source": _src(
                    "PS-027",
                    "https://irs.gov/tax-professionals/eitc-central/repayment-caps-eliminated-for-excess-advance-payments-of-the-premium-tax-credit",
                    "IRS",
                ),
            },
            "medicare_alj_amount_in_controversy_usd_2027": {
                "value": 200,
                "source": _src(
                    "PS-061",
                    "https://cms.gov/Medicare/Appeals-and-Grievances/OrgMedFFSAppeals/OMHA-ALJ-Hearing",
                    "CMS",
                ),
            },
            "medicare_federal_court_amount_in_controversy_usd_2027": {
                "value": 2000,
                "effective_date": "2027-01-01",
                "source": _src(
                    "PS-060", "https://cms.gov/medicare/appeals-and-grievances/mmcag/fed", "CMS"
                ),
            },
            "pa_pid_external_review_months": {
                "value": 4,
                "source": _src(
                    "PS-042",
                    "https://www.palegis.us/statutes/consolidated/view-statute?SESSYR=2022&SESSIND=0&ACTNUM=0146.&SMTHLWIND=&CHPT=000.&SCTN=007.&SUBSCTN=000",
                    "PA General Assembly",
                ),
            },
            "pa_ma_chip_appeal_days_notice_date": {
                "value": 30,
                "source": _src(
                    "PS-055",
                    "https://pacodeandbulletin.gov/Display/pacode?d=reduce&file=/secure/pacode/data/055/chapter275/subchapAtoc.html",
                    "Pennsylvania Code and Bulletin",
                ),
            },
            "pennie_eligibility_appeal_days": {
                "value": 90,
                "source": _src(
                    "PS-059",
                    "https://ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-155/subpart-F/section-155.520",
                    "eCFR",
                ),
            },
            "medicare_redetermination_days_from_presumed_receipt": {
                "value": 120,
                "presumed_receipt_offset_days": 5,
                "source": _src(
                    "PS-056",
                    "https://ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-405/subpart-I/subject-group-ECFRb9598276d36c135/section-405.942",
                    "eCFR",
                ),
            },
        },
    }


def main() -> None:
    datasets = [
        ("pa_py2027_rate_filings.json", build_py2027_rate_filings()),
        ("pa_rating_areas_counties_hios.json", build_rating_areas()),
        ("pa_2027_program_parameters.json", build_program_parameters()),
    ]
    POND.mkdir(parents=True, exist_ok=True)
    ASSETS.mkdir(parents=True, exist_ok=True)
    for name, obj in datasets:
        payload = canonical_json(obj)
        atomic_write(POND / name, payload)
        atomic_write(ASSETS / name, payload)

    # README
    readme = (
        "# Real-World Data Pond (Keystone Health)\n\n"
        f"Verified {VERIFIED}. Official primary-source datasets folded into the Android app assets "
        "(`app/src/main/assets/real_world/`) with byte-identical copies.\n\n"
        "| File | Records / Parameters | Real-World Origin |\n"
        "|---|---:|---|\n"
        "| `pa_py2027_rate_filings.json` | 31 carrier rate filings | PA Insurance Department PY2027 ACA individual-market posted filings |\n"
        "| `pa_rating_areas_counties_hios.json` | 9 rating areas, 67 counties | PA PID / CMS SBE 2026 + URRT 2027 identifier index |\n"
        "| `pa_2027_program_parameters.json` | 24 sourced parameters | PA DHS, CMS, IRS, Pennie/PHIEA, PA Code, eCFR |\n\n"
        "Manifest: `REAL_WORLD.sha256` (LC_ALL=C sorted, sha256sum-compatible). "
        "Every parameter carries `data_pond_source_id`, `url`, `publisher`, and `verified_date`.\n"
    )
    atomic_write(POND / "README.md", readme)
    atomic_write(ASSETS / "README.md", readme)

    lines = []
    for p in sorted(POND.iterdir()):
        if p.is_file() and p.name != "REAL_WORLD.sha256":
            digest = hashlib.sha256(p.read_bytes()).hexdigest()
            lines.append(f"{digest}  {p.name}")
    manifest = "\n".join(sorted(lines)) + "\n"  # LC_ALL=C whole-line sort
    atomic_write(POND / "REAL_WORLD.sha256", manifest)
    atomic_write(ASSETS / "REAL_WORLD.sha256", manifest)
    print(f"Built {len(datasets)} real-world datasets + README + REAL_WORLD.sha256 in {POND}")
    print(f"Folded byte-identical copies into {ASSETS}")


if __name__ == "__main__":
    main()
