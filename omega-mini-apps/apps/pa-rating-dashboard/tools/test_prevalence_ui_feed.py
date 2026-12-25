import json
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

from dark_pattern_guard import ClaimRecord, DarkPatternLedger
from prevalence_ui_feed import (
    PUBLIC_AUDIT_BANNER_HEADLINE,
    build_prevalence_ui_payload,
    write_prevalence_ui_json,
)


class TestPrevalenceUIFeed(unittest.TestCase):
    def test_payload_exposes_all_caps_banner_and_redos_carc_counts(self) -> None:
        ledger = DarkPatternLedger(":memory:", alert_sink=lambda _: None)
        ledger.audit_claim(
            ClaimRecord(
                claim_id="CLM-UI-1",
                insurer_name="Keystone Shield Health",
                service_date="2026-06-10",
                medical_code="99213",
                billed_amount=Decimal("200.00"),
                allowed_amount=Decimal("120.00"),
                paid_amount=Decimal("0.00"),
                denial_reason="N/A",
                carc_code="CARC-96",
                raw_narrative="(" * 17000,
            )
        )

        payload = build_prevalence_ui_payload(
            ledger, eligible_counts={"Keystone Shield Health|2026-06|99213": 25}
        )
        self.assertEqual(payload["banner"]["headline"], PUBLIC_AUDIT_BANNER_HEADLINE)
        self.assertGreaterEqual(payload["summary"]["total_redos_hits"], 1)
        self.assertGreaterEqual(payload["summary"]["total_carc_hits"], 1)
        self.assertTrue(
            any(
                r["insurer_name"] == "Keystone Shield Health"
                and r["service_date"] == "2026-06-10"
                and r["medical_code"] == "99213"
                and r["carc_code"] == "CARC-96"
                for r in payload["rows"]
            )
        )

    def test_suppression_and_complementary_suppression(self) -> None:
        ledger = DarkPatternLedger(":memory:", alert_sink=lambda _: None)
        for code in ("99213", "99214", "99215"):
            ledger.audit_claim(
                ClaimRecord(
                    claim_id=f"CLM-SUP-{code}",
                    insurer_name="Keystone Shield Health",
                    service_date="2026-06-10",
                    medical_code=code,
                    billed_amount=Decimal("200.00"),
                    allowed_amount=Decimal("120.00"),
                    paid_amount=Decimal("0.00"),
                    denial_reason="OTHER",
                    carc_code="CARC-50",
                )
            )
        eligible = {
            "Keystone Shield Health|2026-06|99213": 20,
            "Keystone Shield Health|2026-06|99214": 30,
            "Keystone Shield Health|2026-06|99215": 5,
        }
        payload = build_prevalence_ui_payload(ledger, eligible_counts=eligible)
        codes_present = {r["medical_code"] for r in payload["rows"]}
        # 99215 suppressed (n=5<11); exactly-one-suppressed group also
        # complementary-suppresses the smallest visible cell (99213, n=20).
        self.assertEqual(codes_present, {"99214"})
        self.assertEqual(payload["summary"]["suppressed_cells"], 2)
        visible_row = payload["rows"][0]
        self.assertEqual(visible_row["eligible_claims"], 30)
        self.assertGreater(visible_row["prevalence_rate"], 0)

        # No denominators supplied -> every cell suppressed, totals zeroed.
        bare = build_prevalence_ui_payload(ledger)
        self.assertEqual(bare["rows"], [])
        self.assertEqual(bare["summary"]["total_hits"], 0)
        self.assertEqual(bare["summary"]["suppressed_cells"], 3)

    def test_atomic_json_export_sets_0600_mode(self) -> None:
        ledger = DarkPatternLedger(":memory:", alert_sink=lambda _: None)
        with tempfile.TemporaryDirectory() as tmp:
            out_file = Path(tmp) / "prevalence_ui.json"
            written = write_prevalence_ui_json(ledger, out_file)
            self.assertTrue(written.exists())
            self.assertEqual(written.stat().st_mode & 0o777, 0o600)
            loaded = json.loads(written.read_text(encoding="utf-8"))
            self.assertIn("summary", loaded)
            self.assertIn("rows", loaded)


if __name__ == "__main__":
    unittest.main()
