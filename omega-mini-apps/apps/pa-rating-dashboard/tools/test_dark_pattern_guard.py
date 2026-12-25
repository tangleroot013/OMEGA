import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

from dark_pattern_guard import (
    ClaimRecord,
    DarkPatternLedger,
    is_canonical_script_path,
    mad_and_iqr_consensus,
)


class TestDarkPatternGuard(unittest.TestCase):
    def setUp(self) -> None:
        self.alerts: list[str] = []
        self.ledger = DarkPatternLedger(":memory:", alert_sink=self.alerts.append)

    def test_zero_payment_and_vague_rationale_logged_loudly_with_insurer_date_code(self) -> None:
        rec = ClaimRecord(
            claim_id="CLM-001",
            insurer_name="Keystone Shield Health",
            service_date="2026-04-15",
            medical_code="99214",
            billed_amount=Decimal("250.00"),
            allowed_amount=Decimal("180.00"),
            paid_amount=Decimal("0.00"),
            denial_reason="OTHER",
            carc_code="CARC-50",
        )
        hits = self.ledger.audit_claim(rec)
        self.assertGreaterEqual(len(hits), 2)
        self.assertTrue(
            any("[LOUD_TRAP_ALERT]" in a and "Keystone Shield Health" in a for a in self.alerts)
        )

        summary = self.ledger.prevalence_summary()
        self.assertTrue(
            any(
                r["insurer_name"] == "Keystone Shield Health"
                and r["service_date"] == "2026-04-15"
                and r["medical_code"] == "99214"
                and r["carc_code"] == "CARC-50"
                and r["carc_hit_count"] >= 1
                for r in summary
            )
        )

    def test_redos_oversized_narrative_increments_redos_prevalence(self) -> None:
        oversized = "(" * 20000
        rec = ClaimRecord(
            claim_id="CLM-REDOS-1",
            insurer_name="Penn Valley Insurers",
            service_date="2026-05-02",
            medical_code="27447",
            billed_amount=Decimal("1200.00"),
            allowed_amount=Decimal("900.00"),
            paid_amount=Decimal("720.00"),
            carc_code="CARC-96",
            raw_narrative=oversized,
        )
        self.ledger.audit_claim(rec)
        totals = self.ledger.total_redos_and_carc_prevalence()
        self.assertGreaterEqual(totals["total_redos_hits"], 1)
        self.assertGreaterEqual(totals["total_carc_hits"], 1)

    def test_outlier_flooding_requires_multi_method_consensus(self) -> None:
        baseline = [
            Decimal("150.00"),
            Decimal("160.00"),
            Decimal("155.00"),
            Decimal("158.00"),
            Decimal("162.00"),
        ]
        flagged, _ = mad_and_iqr_consensus(baseline, Decimal("2500.00"))
        self.assertTrue(flagged)

    def test_mad_degenerate_fallback_and_insufficient_baseline_logged(self) -> None:
        # MAD = 0 cell: scaled MeanAD substitute must still allow a MAD vote,
        # and the degeneracy itself must be logged, never silently skipped.
        degenerate = [Decimal("100.00")] * 4 + [Decimal("150.00")]
        flagged, stats = mad_and_iqr_consensus(degenerate, Decimal("500.00"))
        self.assertTrue(flagged)
        self.assertEqual(stats["mad_degenerate"], "true")

        rec = ClaimRecord(
            claim_id="CLM-DEGEN-1",
            insurer_name="Keystone Shield Health",
            service_date="2026-06-11",
            medical_code="99213",
            billed_amount=Decimal("500.00"),
            allowed_amount=Decimal("300.00"),
            paid_amount=Decimal("300.00"),
        )
        hits = self.ledger.audit_claim(rec, peer_billed_amounts=degenerate)
        self.assertTrue(any(h.signal_code == "MAD_DEGENERATE" for h in hits))
        self.assertTrue(any(h.signal_code == "CONSENSUS_OUTLIER_FLAG" for h in hits))

        small = self.ledger.audit_claim(
            ClaimRecord(
                claim_id="CLM-SMALL-1",
                insurer_name="Keystone Shield Health",
                service_date="2026-06-12",
                medical_code="99213",
                billed_amount=Decimal("999.00"),
                allowed_amount=Decimal("500.00"),
                paid_amount=Decimal("500.00"),
            ),
            peer_billed_amounts=[Decimal("100.00"), Decimal("120.00")],
        )
        self.assertTrue(any(h.signal_code == "INSUFFICIENT_BASELINE" for h in small))

    def test_canonical_script_path_prevents_nested_decoy_skip(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            real_script = Path(tmp) / "purge.py"
            real_script.write_text("# real\n", encoding="utf-8")
            nested_decoy = Path(tmp) / "uploads" / "purge.py"
            nested_decoy.parent.mkdir(parents=True)
            nested_decoy.write_text("# decoy\n", encoding="utf-8")

            self.assertTrue(is_canonical_script_path(real_script, real_script))
            self.assertFalse(is_canonical_script_path(nested_decoy, real_script))


if __name__ == "__main__":
    unittest.main()
