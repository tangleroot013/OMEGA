#!/usr/bin/env python3
"""Unit tests for pa_appeal_deadlines.py."""

import importlib.util
import pathlib
import sys
import unittest
from datetime import date


def _load_module():
    module_path = pathlib.Path(__file__).resolve().with_name("scripts") / "pa_appeal_deadlines.py"
    spec = importlib.util.spec_from_file_location("pa_appeal_deadlines", module_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load {module_path}")
    module = importlib.util.module_from_spec(spec)
    sys.modules["pa_appeal_deadlines"] = module
    spec.loader.exec_module(module)
    return module


pad = _load_module()


class TestAddMonthsClamping(unittest.TestCase):
    def test_january_31_to_non_leap_february(self) -> None:
        self.assertEqual(pad.add_months(date(2027, 1, 31), 1), date(2027, 2, 28))

    def test_january_31_to_leap_february(self) -> None:
        self.assertEqual(pad.add_months(date(2028, 1, 31), 1), date(2028, 2, 29))

    def test_four_month_pid_external_review_clamping(self) -> None:
        # Pennie external review window: 4 months from October 31 -> February 28 (non-leap)
        self.assertEqual(pad.add_months(date(2026, 10, 31), 4), date(2027, 2, 28))
        # Six-month clamping from August 31 -> February 28 (non-leap)
        self.assertEqual(pad.add_months(date(2026, 8, 31), 6), date(2027, 2, 28))


class TestFiveDayMailOffset(unittest.TestCase):
    def test_presumed_five_day_receipt_offset_medicare_level_1(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "INTERNAL_APPEAL",
                "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
                "presumed_receipt_offset_days": 5,
                "notice_date": "2026-12-25",
                "medicare_level": 1,
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["anchor_date"], "2026-12-30")
        self.assertEqual(result["deadlines"]["redetermination_due"], "2027-04-29")

    def test_rebuttal_override_warns_without_evidence_ref(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "INTERNAL_APPEAL",
                "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
                "presumed_receipt_offset_days": 5,
                "notice_date": "2026-12-25",
                "actual_receipt_date": "2027-01-04",
                "medicare_level": 1,
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["anchor_date"], "2027-01-04")
        codes = [f["code"] for f in result["findings"]]
        self.assertIn("UNSUBSTANTIATED_REBUTTAL", codes)

    def test_rebuttal_override_clean_with_evidence_ref(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "INTERNAL_APPEAL",
                "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
                "presumed_receipt_offset_days": 5,
                "notice_date": "2026-12-25",
                "actual_receipt_date": "2027-01-04",
                "rebuttal_evidence_ref": "USPS-TRACK-9400111899223847",
                "medicare_level": 1,
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["findings"], [])

    def test_missing_offset_is_error_and_falls_back_to_five_days(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "INTERNAL_APPEAL",
                "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
                "notice_date": "2027-01-01",
                "medicare_level": 1,
            }
        )
        self.assertFalse(result["valid"])
        self.assertEqual(result["anchor_date"], "2027-01-06")
        codes = [f["code"] for f in result["findings"]]
        self.assertIn("MISSING_RECEIPT_OFFSET", codes)


class TestMedicaidAidPaidPendingCutoffs(unittest.TestCase):
    def test_aid_paid_pending_cutoff_is_day_before_effective_date(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICAID_MA",
                "action_type": "ELIGIBILITY",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2027-01-10",
                "action_effective_date": "2027-01-25",
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["anchor_date"], "2027-01-10")
        self.assertEqual(result["deadlines"]["appeal_due"], "2027-02-09")
        self.assertEqual(result["deadlines"]["aid_paid_pending_before"], "2027-01-24")

    def test_effective_date_before_notice_date_emits_warning(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICAID_MA",
                "action_type": "ELIGIBILITY",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2027-01-20",
                "action_effective_date": "2027-01-15",
            }
        )
        self.assertTrue(result["valid"])
        codes = [f["code"] for f in result["findings"]]
        self.assertIn("EFFECTIVE_BEFORE_NOTICE", codes)

    def test_medicaid_pid_routing_blocked(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICAID_MA",
                "action_type": "EXTERNAL_REVIEW",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2027-01-10",
                "venue_type": "PID_COMMERCIAL_PORTAL",
                "excludes_pid_external_review": False,
            }
        )
        self.assertFalse(result["valid"])
        codes = [f["code"] for f in result["findings"]]
        self.assertIn("INVALID_PID_ROUTING", codes)


class TestMedicare2027AICThresholds(unittest.TestCase):
    def test_level_3_alj_requires_200_in_2027(self) -> None:
        low = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "HEARING_ESCALATION",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2027-01-10",
                "medicare_level": 3,
                "amount_in_controversy_usd": 199.99,
            }
        )
        ok = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "HEARING_ESCALATION",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2027-01-10",
                "medicare_level": 3,
                "amount_in_controversy_usd": 200.0,
            }
        )
        self.assertFalse(low["valid"])
        self.assertTrue(ok["valid"])

    def test_level_5_federal_court_cutover_2026_vs_2027(self) -> None:
        # 2026 anchor: $1,960 passes
        y2026 = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "HEARING_ESCALATION",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2026-12-28",
                "medicare_level": 5,
                "amount_in_controversy_usd": 1960,
            }
        )
        # 2027 anchor (via 5-day receipt offset from 2026-12-28 -> 2027-01-02): $1,960 fails
        y2027_fail = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "HEARING_ESCALATION",
                "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
                "presumed_receipt_offset_days": 5,
                "notice_date": "2026-12-28",
                "medicare_level": 5,
                "amount_in_controversy_usd": 1960,
            }
        )
        # 2027 anchor with $2,000 passes
        y2027_pass = pad.compute_deadlines(
            {
                "program": "MEDICARE",
                "action_type": "HEARING_ESCALATION",
                "clock_basis": "RECEIPT_DATE_PRESUMED_5D",
                "presumed_receipt_offset_days": 5,
                "notice_date": "2026-12-28",
                "medicare_level": 5,
                "amount_in_controversy_usd": 2000,
            }
        )
        self.assertTrue(y2026["valid"])
        self.assertFalse(y2027_fail["valid"])
        self.assertTrue(y2027_pass["valid"])


class TestPennieDeadlines(unittest.TestCase):
    def test_eligibility_appeal_90_day_window_from_determination_date(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "PENNIE",
                "action_type": "ELIGIBILITY",
                "clock_basis": "FINAL_DETERMINATION_DATE",
                "notice_date": "2027-01-05",
                "final_determination_date": "2027-01-10",
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["anchor_date"], "2027-01-10")
        self.assertEqual(result["deadlines"]["eligibility_appeal_due"], "2027-04-10")
        self.assertEqual(result["deadlines"]["hhs_appeal_of_state_decision_due"], "2027-02-09")

    def test_eligibility_appeal_falls_back_to_notice_date_when_determination_omitted(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "PENNIE",
                "action_type": "ELIGIBILITY",
                "clock_basis": "FINAL_DETERMINATION_DATE",
                "notice_date": "2027-03-01",
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["anchor_date"], "2027-03-01")
        self.assertEqual(result["deadlines"]["eligibility_appeal_due"], "2027-05-30")

    def test_pid_external_review_4_month_window_and_iro_clocks(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "PENNIE",
                "action_type": "EXTERNAL_REVIEW",
                "clock_basis": "FINAL_DETERMINATION_DATE",
                "notice_date": "2026-10-25",
                "final_determination_date": "2026-10-31",
            }
        )
        self.assertTrue(result["valid"])
        self.assertEqual(result["anchor_date"], "2026-10-31")
        self.assertEqual(result["deadlines"]["pid_external_review_due"], "2027-02-28")
        self.assertEqual(result["deadlines"]["iro_additional_info_due"], "2026-11-15")
        self.assertEqual(result["deadlines"]["iro_standard_decision_due"], "2026-12-15")
        self.assertIn("40 P.S. § 991.2164e", result["authority"])


class TestInvalidInputs(unittest.TestCase):
    def test_unknown_clock_basis_reports_error(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "MEDICAID_MA",
                "action_type": "ELIGIBILITY",
                "clock_basis": "POSTMARK_DATE",
                "notice_date": "2027-01-10",
            }
        )
        self.assertFalse(result["valid"])
        codes = [f["code"] for f in result["findings"]]
        self.assertIn("UNKNOWN_CLOCK_BASIS", codes)
        errors = [
            f["message"]
            for f in result["findings"]
            if f["code"] == "UNKNOWN_CLOCK_BASIS" and f["severity"] == "ERROR"
        ]
        self.assertTrue(errors)

    def test_unknown_program_reports_error(self) -> None:
        result = pad.compute_deadlines(
            {
                "program": "TRICARE_PA_TEST",
                "action_type": "ELIGIBILITY",
                "clock_basis": "NOTICE_DATE",
                "notice_date": "2027-01-10",
            }
        )
        self.assertFalse(result["valid"])
        codes = [f["code"] for f in result["findings"]]
        self.assertIn("UNKNOWN_PROGRAM", codes)
        errors = [
            f["message"]
            for f in result["findings"]
            if f["code"] == "UNKNOWN_PROGRAM" and f["severity"] == "ERROR"
        ]
        self.assertTrue(errors)


class TestMissingKeysAndActionTypes(unittest.TestCase):
    def test_missing_notice_date_raises_key_error(self) -> None:
        with self.assertRaises(KeyError):
            pad.compute_deadlines(
                {
                    "program": "MEDICAID_MA",
                    "action_type": "ELIGIBILITY",
                    "clock_basis": "NOTICE_DATE",
                }
            )

    def test_missing_program_raises_key_error(self) -> None:
        with self.assertRaises(KeyError):
            pad.compute_deadlines(
                {
                    "action_type": "ELIGIBILITY",
                    "clock_basis": "NOTICE_DATE",
                    "notice_date": "2027-01-10",
                }
            )

    def test_missing_clock_basis_raises_key_error(self) -> None:
        with self.assertRaises(KeyError):
            pad.compute_deadlines(
                {
                    "program": "MEDICAID_MA",
                    "action_type": "ELIGIBILITY",
                    "notice_date": "2027-01-10",
                }
            )

    def test_unrecognized_action_type_reports_error_for_all_programs(self) -> None:
        for program in ("MEDICAID_MA", "CHIP", "MEDICARE", "PENNIE"):
            with self.subTest(program=program):
                payload = {
                    "program": program,
                    "action_type": "BOGUS_ACTION",
                    "clock_basis": "NOTICE_DATE",
                    "notice_date": "2027-01-10",
                }
                if program == "MEDICARE":
                    payload["medicare_level"] = 1

                result = pad.compute_deadlines(payload)
                self.assertFalse(result["valid"])
                self.assertEqual(result["deadlines"], {})
                self.assertEqual(result["authority"], "")
                codes = [f["code"] for f in result["findings"]]
                self.assertIn("UNKNOWN_ACTION_TYPE", codes)


if __name__ == "__main__":
    unittest.main(verbosity=2)
