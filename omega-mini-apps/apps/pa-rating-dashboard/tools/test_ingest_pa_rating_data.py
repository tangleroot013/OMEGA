#!/usr/bin/env python3
"""Unit tests for zero-dependency Pennie SBE-PUF and PID CSV ingestion ETL."""

from __future__ import annotations

import importlib.util
import io
import json
import os
import stat
import sys
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path


def _load_ingest_module():
    module_path = Path(__file__).resolve().parent / "ingest_pa_rating_data.py"
    spec = importlib.util.spec_from_file_location("ingest_pa_rating_data", str(module_path))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load module spec from {module_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules["ingest_pa_rating_data"] = module
    spec.loader.exec_module(module)
    return module


ingest = _load_ingest_module()


class TestIngestPaRatingData(unittest.TestCase):
    def test_all_67_pa_counties_and_odd_fips_codes(self) -> None:
        fips_list = sorted(ingest.PA_COUNTY_RA.keys())
        self.assertEqual(len(fips_list), 67)
        self.assertEqual(fips_list[0], "42001")
        self.assertEqual(fips_list[-1], "42133")
        self.assertEqual(ingest.PA_COUNTY_RA["42001"][0], "Adams")
        self.assertEqual(ingest.PA_COUNTY_RA["42077"], ("Lehigh", "RA6"))
        # Corrected canonical bindings (draft map had Philadelphia RA1 / York RA9)
        self.assertEqual(ingest.PA_COUNTY_RA["42101"], ("Philadelphia", "RA8"))
        self.assertEqual(ingest.PA_COUNTY_RA["42133"], ("York", "RA7"))
        self.assertEqual(ingest.PA_COUNTY_RA["42003"], ("Allegheny", "RA4"))
        self.assertEqual(ingest.PA_COUNTY_RA["42017"], ("Bucks", "RA8"))

        for fips in fips_list:
            self.assertRegex(fips, r"^42\d{3}$")
            self.assertEqual(int(fips) % 2, 1)
            _, ra_id = ingest.PA_COUNTY_RA[fips]
            self.assertRegex(ra_id, r"^RA[1-9]$")

        # 4-digit "2077" (missing leading 4) normalizes to canonical 42077
        self.assertEqual(ingest.normalize_fips("2077"), "42077")
        self.assertEqual(ingest.normalize_fips("FIPS: 42-101"), "42101")
        self.assertIsNone(ingest.normalize_fips("99999"))
        self.assertIsNone(ingest.normalize_fips("36061"))  # New York County, not PA

    def test_five_char_and_fourteen_char_hios_ids(self) -> None:
        issuer_only_row = {
            "county_fips": "42077",
            "hios_issuer_id": "33871",
        }
        issuer_id, plan_id = ingest.normalize_hios(issuer_only_row)
        self.assertEqual(issuer_id, "33871")
        self.assertIsNone(plan_id)

        alphanumeric_plan_row = {
            "county_fips": "42101",
            "hios_plan_id": "22444PA0010002",
        }
        iss_2, plan_2 = ingest.normalize_hios(alphanumeric_plan_row)
        self.assertEqual(iss_2, "22444")
        self.assertEqual(plan_2, "22444PA0010002")

        numeric_14_plan_row = {
            "county_fips": "42003",
            "hios_id": "12345000010003",
        }
        iss_3, plan_3 = ingest.normalize_hios(numeric_14_plan_row)
        self.assertEqual(iss_3, "12345")
        self.assertEqual(plan_3, "12345000010003")

    def test_decimal_rounding_and_aggregation(self) -> None:
        csv_text = (
            b"county_fips,hios_plan_id,metal_level,silver_benchmark,rate_change_pct,enrollment\n"
            b"42077,33871PA0010001,Silver,$410.125,5.1255%,120\n"
            b"42077,33871PA0010002,Silver,$410.126,5.1256%,80\n"
            b"42077,33871PA0010003,Bronze,$320.000,2.0000%,500\n"
        )

        parsed = ingest.parse_records(csv_text, provenance="PENNIE_SBE_PUF")
        self.assertEqual(len(parsed), 3)
        self.assertEqual(parsed[0].silver_benchmark, Decimal("410.13"))
        self.assertEqual(parsed[0].rate_change_pct, Decimal("5.1255"))

        aggregated = ingest.aggregate_dataset(parsed)
        self.assertEqual(aggregated["data_mode"], "LIVE_INGESTED")
        self.assertTrue(aggregated["replaces_sample_seed"])
        self.assertEqual(len(aggregated["county_hios_records"]), 1)

        rec = aggregated["county_hios_records"][0]
        self.assertEqual(rec["county_fips"], "42077")
        self.assertEqual(rec["hios_issuer_id"], "33871")
        self.assertEqual(
            rec["hios_plan_ids"], ["33871PA0010001", "33871PA0010002", "33871PA0010003"]
        )
        # Average of 410.13 and 410.13 is 410.13; average of 5.1255, 5.1256, 2.0000 is 4.0837
        self.assertEqual(rec["silver_benchmark"], "410.13")
        self.assertEqual(rec["rate_change_pct"], "4.0837")
        self.assertEqual(rec["enrollment"], 700)
        self.assertEqual(aggregated["by_rating_area"]["RA6"]["total_enrollment"], 700)

    def test_atomic_output_write_and_cli_flow(self) -> None:
        with tempfile.TemporaryDirectory(dir=os.environ.get("TMPDIR")) as tmpdir:
            tmp_path = Path(tmpdir)
            pennie_csv = tmp_path / "pennie.csv"
            pid_csv = tmp_path / "pid.csv"
            out_json = tmp_path / "nested" / "live_rating_seed.json"

            pennie_csv.write_text(
                "county_fips,hios_plan_id,metal_level,silver_benchmark,enrollment\n"
                "42077,33871PA0010001,Silver,450.005,1000\n",
                encoding="utf-8",
            )
            pid_csv.write_text(
                "county_fips,hios_issuer_id,rate_change_pct\n42077,33871,12.3456\n",
                encoding="utf-8",
            )

            exit_code = ingest.main(
                [
                    "--pennie-sbe-puf",
                    str(pennie_csv),
                    "--pid-rate-review",
                    str(pid_csv),
                    "--out-file",
                    str(out_json),
                ]
            )
            self.assertEqual(exit_code, 0)
            self.assertTrue(out_json.is_file())

            mode = stat.S_IMODE(out_json.stat().st_mode)
            self.assertEqual(mode, 0o600)

            # Ensure no leftover temp files remain in target directory
            leftovers = [
                p.name for p in out_json.parent.iterdir() if p.name != "live_rating_seed.json"
            ]
            self.assertEqual(leftovers, [])

            payload = json.loads(out_json.read_text(encoding="utf-8"))
            self.assertEqual(payload["data_mode"], "LIVE_INGESTED")
            self.assertEqual(len(payload["county_hios_records"]), 1)
            rec = payload["county_hios_records"][0]
            self.assertEqual(rec["silver_benchmark"], "450.01")
            self.assertEqual(rec["rate_change_pct"], "12.3456")
            self.assertEqual(rec["provenances"], ["PENNIE_SBE_PUF", "PID_RATE_REVIEW"])

            # Verify empty valid rows exits with code 2 and does not overwrite valid output
            empty_csv = tmp_path / "empty.csv"
            empty_csv.write_text("county_fips,hios_issuer_id\n99999,INVALID\n", encoding="utf-8")
            stderr_buf = io.StringIO()
            orig_stderr = sys.stderr
            try:
                sys.stderr = stderr_buf
                empty_code = ingest.main(
                    [
                        "--pennie-sbe-puf",
                        str(empty_csv),
                        "--pid-rate-review",
                        str(empty_csv),
                        "--out-file",
                        str(out_json),
                    ]
                )
            finally:
                sys.stderr = orig_stderr
            self.assertEqual(empty_code, 2)
            self.assertEqual(json.loads(out_json.read_text(encoding="utf-8")), payload)


if __name__ == "__main__":
    unittest.main()
