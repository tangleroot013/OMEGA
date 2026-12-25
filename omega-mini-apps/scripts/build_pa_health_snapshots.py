#!/usr/bin/env python3
"""Build canonical 2027 PA public health statutory snapshot records."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from validate_pa_health_snapshots import write_canonical_atomic  # noqa: E402

OUT = ROOT / "snapshots"
V = "2026-12-25"


def src(url: str, source_type: str, publisher: str) -> dict:
    return {"url": url, "source_type": source_type, "publisher": publisher, "retrieved_at": V}


PA_DHS = "Pennsylvania Department of Human Services (PA DHS)"
CMS = "Centers for Medicare & Medicaid Services (CMS)"


def deadline(
    clock: str, value: int | None, unit: str, cite: str, offset: int | None = None
) -> dict:
    d = {
        "clock_basis": clock,
        "window_value": value,
        "window_unit": unit,
        "authority_citation": cite,
    }
    if offset is not None:
        d["presumed_receipt_offset_days"] = offset
    return d


RECORDS = [
    {
        "schema_version": "1.0.0",
        "snapshot_id": "ma-2027-work-engagement",
        "program": "MEDICAID_MA",
        "rule_layer": "OPERATIONAL_WINDOW",
        "title": "PA Medicaid Expansion Work & Community Engagement (Hold-Harmless Phase)",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "enforcement_start_date": "2027-07-01",
        "expiration_date": "2027-06-30",
        "status": "HOLD_HARMLESS",
        "verified_date": V,
        "authority_citation": "P.L. 119-21 (H.R. 1) § 71119; PA DHS Medicaid Changes Guidance",
        "source_urls": [
            src(
                "https://www.govinfo.gov/link/plaw/119/public/21",
                "PRIMARY_STATUTE",
                "U.S. Congress / GovInfo",
            ),
            src(
                "https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-changes",
                "STATE_AGENCY",
                PA_DHS,
            ),
            src(
                "https://www.pa.gov/agencies/dhs/newsroom/shapiro-admin-opt-in-to-six-month-hold-harmless-to-help-medicaid",
                "STATE_AGENCY",
                PA_DHS,
            ),
        ],
        "parameters": {
            "target_population": "expansion_adults_19_64_non_exempt",
            "hours_per_month": 80,
            "monthly_income_alt_usd": 580,
            "exempt_caregiver_child_under_age": 14,
            "renewal_cycle_months": 6,
            "retroactive_months_expansion": 1,
            "retroactive_months_other": 2,
        },
        "audit_notes": "Coverage is not terminated solely for unmet work hours between 2027-01-01 and 2027-06-30; full enforcement begins 2027-07-01.",
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "ma-2027-retroactive-and-renewals",
        "program": "MEDICAID_MA",
        "rule_layer": "MUTABLE_THRESHOLD",
        "title": "PA Medicaid Six-Month Renewals and Retroactive Coverage Compression",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "status": "FINALIZED",
        "verified_date": V,
        "authority_citation": "P.L. 119-21 (H.R. 1) §§ 71107, 71112; PA DHS MAB 99-26-08",
        "source_urls": [
            src(
                "https://www.govinfo.gov/link/plaw/119/public/21",
                "PRIMARY_STATUTE",
                "U.S. Congress / GovInfo",
            ),
            src(
                "https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/documents/forms-and-pubs-omap/mab2026100101.pdf",
                "STATE_AGENCY",
                PA_DHS,
            ),
            src(
                "https://www.pa.gov/agencies/dhs/resources/medicaid/faq-medicaid-changes",
                "STATE_AGENCY",
                PA_DHS,
            ),
        ],
        "parameters": {
            "renewal_cycle_months_expansion": 6,
            "renewal_transition": "after first 2027 determination",
            "retroactive_months_expansion": 1,
            "retroactive_months_other": 2,
            "retroactive_months_state_funded": 3,
        },
        "audit_notes": "Retroactive limits apply to applications received on or after 2027-01-01; applications received earlier retain 3 months.",
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "chip-2027-eligibility-and-rates",
        "program": "CHIP",
        "rule_layer": "MUTABLE_THRESHOLD",
        "title": "PA CHIP Eligibility Boundary and 2027 Insurer Rate Table Segregation",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "status": "FINALIZED",
        "verified_date": V,
        "authority_citation": "Social Security Act Title XXI; PA DHS CHIP Eligibility and Benefits",
        "source_urls": [
            src(
                "https://www.pa.gov/agencies/dhs/resources/chip/eligibility-and-benefits",
                "STATE_AGENCY",
                PA_DHS,
            ),
            src("https://medicaid.gov/chip/chip-eligibility-enrollment", "FEDERAL_REGULATION", CMS),
        ],
        "parameters": {
            "max_age_years": 18,
            "pa_residency_required": True,
            "uninsured_and_non_ma_required": True,
            "fpig_effective_date": "2026-03-01",
            "carrier_rate_effective_date": "2027-01-01",
            "referral_to_ma_below_chip_floor": True,
        },
        "audit_notes": "Keep the 2026 FPIG income chart separate from the 2027 participating insurer rate table under distinct effective_date values.",
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "medicare-2027-aic-thresholds",
        "program": "MEDICARE",
        "rule_layer": "MUTABLE_THRESHOLD",
        "title": "Medicare CY 2027 Amount-in-Controversy Thresholds and Rulemaking Dockets",
        "jurisdiction": "FEDERAL",
        "effective_date": "2027-01-01",
        "status": "FINALIZED",
        "verified_date": V,
        "authority_citation": "CMS-4208-F3 / CMS-4212-F; 42 CFR § 405.942; CMS CY 2027 Amount-in-Controversy Notice",
        "source_urls": [
            src(
                "https://cms.gov/Medicare/Appeals-and-Grievances/OrgMedFFSAppeals/OMHA-ALJ-Hearing",
                "FEDERAL_REGULATION",
                CMS,
            ),
            src(
                "https://cms.gov/medicare/appeals-and-grievances/mmcag/fed",
                "FEDERAL_REGULATION",
                CMS,
            ),
            src(
                "https://ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-405/subpart-I/subject-group-ECFRb9598276d36c135/section-405.942",
                "FEDERAL_REGULATION",
                "eCFR / National Archives",
            ),
        ],
        "parameters": {
            "alj_amount_in_controversy_usd_2026": 200,
            "alj_amount_in_controversy_usd_2027": 200,
            "federal_court_amount_in_controversy_usd_2026": 1960,
            "federal_court_amount_in_controversy_usd_2027": 2000,
            "electronic_prior_authorization_readiness": "2027-01-01",
        },
        "audit_notes": "Level 5 federal district court AIC increases from $1,960 (2026) to $2,000 on/after 2027-01-01; Level 3 ALJ remains $200.",
        "escalation_venue": {
            "primary_venue": "CMS Administrative Law Judge / Office of Medicare Hearings and Appeals",
            "excludes_pid_external_review": False,
            "stages": [
                {
                    "level": "LEVEL_3_ALJ",
                    "venue_name": "Office of Medicare Hearings and Appeals (OMHA ALJ)",
                    "venue_type": "OMHA_ALJ",
                    "amount_in_controversy_usd": 200,
                    "deadline": deadline(
                        "RECEIPT_DATE_PRESUMED_5D", 60, "DAYS", "42 CFR § 405.942", 5
                    ),
                },
                {
                    "level": "LEVEL_5_FEDERAL_COURT",
                    "venue_name": "U.S. District Court",
                    "venue_type": "FEDERAL_DISTRICT_COURT",
                    "amount_in_controversy_usd": 2000,
                    "deadline": deadline(
                        "RECEIPT_DATE_PRESUMED_5D",
                        60,
                        "DAYS",
                        "CMS CY 2027 Amount-in-Controversy Notice",
                        5,
                    ),
                },
            ],
        },
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "pennie-2027-aptc-eligibility",
        "program": "PENNIE",
        "rule_layer": "MUTABLE_THRESHOLD",
        "title": "Pennie 2027 Non-Citizen APTC/CSR Narrowing and Reconciliation Exposure",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "status": "FINALIZED",
        "verified_date": V,
        "authority_citation": "P.L. 119-21 (H.R. 1); 26 U.S.C. § 36B; IRS APTC Repayment Cap Elimination",
        "source_urls": [
            src("https://pennie.com/whatsnew", "EXCHANGE_AUTHORITY", "Pennie"),
            src(
                "https://agency.pennie.com/wp-content/uploads/2026/04/April-2026-Pennie-Advisory-Council-Meeting-Final-Deck.pdf",
                "EXCHANGE_AUTHORITY",
                "Pennsylvania Health Insurance Exchange Authority",
            ),
            src(
                "https://irs.gov/tax-professionals/eitc-central/repayment-caps-eliminated-for-excess-advance-payments-of-the-premium-tax-credit",
                "FEDERAL_REGULATION",
                "Internal Revenue Service",
            ),
        ],
        "parameters": {
            "eligible_non_citizen_groups": [
                "lawful_permanent_residents",
                "cuban_haitian_entrants",
                "cofa_migrants",
            ],
            "enhanced_ptc_expired": "2025-12-31",
            "aptc_repayment_cap_repealed_for_tax_year": 2026,
            "pre_enrollment_affirmation_start": "2027-08-01",
            "oep_2027_start": "2026-11-01",
            "oep_2027_end": "2027-01-15",
            "jan_1_start_cutoff_extended": "2026-12-22",
        },
        "audit_notes": "Do not cite 45 CFR § 155.1025 for external review; use 45 CFR § 147.136 or 40 P.S. § 991.2164e.",
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "ma-2027-appeal-clocks",
        "program": "MEDICAID_MA",
        "rule_layer": "STATUTORY_AUTHORITY",
        "title": "PA MA Eligibility Appeal, Aid-Paid-Pending, and Fair Hearing Clocks",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "status": "ACTIVE",
        "verified_date": V,
        "authority_citation": "55 Pa. Code §§ 275.3(b), 275.4; 42 CFR §§ 431.221, 431.230, 435.916(a)(3)(iii)",
        "source_urls": [
            src(
                "https://pacodeandbulletin.gov/Display/pacode?d=reduce&file=/secure/pacode/data/055/chapter275/subchapAtoc.html",
                "STATE_AGENCY",
                "Pennsylvania Code and Bulletin",
            ),
            src(
                "https://ecfr.gov/current/title-42/chapter-IV/subchapter-C/part-435/subpart-J/subject-group-ECFR0717d3fdf4a090c/section-435.916",
                "FEDERAL_REGULATION",
                "eCFR / National Archives",
            ),
            src(
                "https://pa.gov/agencies/dhs/resources/hearings-and-appeals", "STATE_AGENCY", PA_DHS
            ),
        ],
        "parameters": {"notice_basis": "NOTICE_DATE", "affidavit_exception_months": 6},
        "audit_notes": "PA DHS/CAO clocks run from written notice date; 15-day aid-paid-pending window is a simplified proxy that must be checked against the specific notice.",
        "appeal_deadlines": {
            "dispute_scope": "ELIGIBILITY_OR_ENROLLMENT",
            "eligibility_appeal": deadline("NOTICE_DATE", 30, "DAYS", "55 Pa. Code § 275.3(b)"),
            "aid_paid_pending": deadline(
                "NOTICE_DATE", 15, "DAYS", "55 Pa. Code § 275.4; 42 CFR § 431.230"
            ),
            "missed_renewal_reopening_days": 90,
            "internal_plan_appeal": deadline(
                "NOTICE_DATE", 60, "DAYS", "MCO denial notice & DHS grievance rules"
            ),
            "external_review": deadline(
                "NOTICE_DATE", None, "NONE", "External Grievance Review Process (MCO/DHS); not PID"
            ),
            "clock_notes": "NOTICE_DATE for PA DHS/CAO appeals; excludes PID commercial external review.",
        },
        "escalation_venue": {
            "primary_venue": "PA DHS Bureau of Hearings and Appeals (BHA)",
            "excludes_pid_external_review": True,
            "stages": [
                {
                    "level": "STATE_FAIR_HEARING",
                    "venue_name": "PA DHS Bureau of Hearings and Appeals",
                    "venue_type": "STATE_AGENCY",
                    "deadline": deadline("NOTICE_DATE", 30, "DAYS", "55 Pa. Code § 275.3(b)"),
                },
                {
                    "level": "JUDICIAL_REVIEW",
                    "venue_name": "PA Commonwealth Court",
                    "venue_type": "STATE_APPELLATE_COURT",
                    "deadline": deadline(
                        "EFFECTIVE_DATE",
                        30,
                        "DAYS",
                        "PA Judicial Review from BHA Adjudication and Order",
                    ),
                },
            ],
        },
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "chip-2027-appeal-clocks",
        "program": "CHIP",
        "rule_layer": "STATUTORY_AUTHORITY",
        "title": "PA CHIP Eligibility Appeal and MCO Grievance Clocks",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "status": "ACTIVE",
        "verified_date": V,
        "authority_citation": "55 Pa. Code § 275.3(b); 42 CFR § 431.221",
        "source_urls": [
            src(
                "https://pacodeandbulletin.gov/Display/pacode?d=reduce&file=/secure/pacode/data/055/chapter275/subchapAtoc.html",
                "STATE_AGENCY",
                "Pennsylvania Code and Bulletin",
            ),
            src(
                "https://www.pa.gov/agencies/dhs/resources/chip/eligibility-and-benefits",
                "STATE_AGENCY",
                PA_DHS,
            ),
        ],
        "parameters": {"notice_basis": "NOTICE_DATE"},
        "audit_notes": "CHIP follows the same 30/60/6-month DHS appeal structure as MA; do not route medical-necessity denials to the PID commercial external review portal.",
        "appeal_deadlines": {
            "dispute_scope": "BOTH",
            "eligibility_appeal": deadline("NOTICE_DATE", 30, "DAYS", "55 Pa. Code § 275.3(b)"),
            "aid_paid_pending": deadline(
                "NOTICE_DATE", 15, "DAYS", "DHS/MCO adverse action notice"
            ),
            "internal_plan_appeal": deadline(
                "NOTICE_DATE", 60, "DAYS", "CHIP insurer/MCO denial notice"
            ),
            "external_review": deadline(
                "NOTICE_DATE", None, "NONE", "External Grievance Review Process (MCO/DHS); not PID"
            ),
            "clock_notes": "Separate DHS eligibility appeals from insurer/MCO claim appeals.",
        },
        "escalation_venue": {
            "primary_venue": "PA DHS Bureau of Hearings and Appeals (where applicable) / CHIP MCO grievance",
            "excludes_pid_external_review": True,
            "stages": [
                {
                    "level": "STATE_FAIR_HEARING",
                    "venue_name": "PA DHS Bureau of Hearings and Appeals",
                    "venue_type": "STATE_AGENCY",
                    "deadline": deadline("NOTICE_DATE", 30, "DAYS", "55 Pa. Code § 275.3(b)"),
                }
            ],
        },
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "medicare-2027-appeal-clocks",
        "program": "MEDICARE",
        "rule_layer": "STATUTORY_AUTHORITY",
        "title": "Original Medicare Levels 1-5 Receipt-Presumed Appeal Clocks",
        "jurisdiction": "FEDERAL",
        "effective_date": "2027-01-01",
        "status": "ACTIVE",
        "verified_date": V,
        "authority_citation": "42 CFR §§ 405.942, 405.962; CMS CY 2027 Amount-in-Controversy Notice",
        "source_urls": [
            src(
                "https://ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-405/subpart-I/subject-group-ECFRb9598276d36c135/section-405.942",
                "FEDERAL_REGULATION",
                "eCFR / National Archives",
            ),
            src(
                "https://ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-405/subpart-I/section-405.962",
                "FEDERAL_REGULATION",
                "eCFR / National Archives",
            ),
        ],
        "parameters": {"presumed_receipt_offset_days": 5},
        "audit_notes": "Receipt is presumed 5 calendar days after notice date unless rebutted; record rebuttal_evidence_ref for actual case records.",
        "appeal_deadlines": {
            "dispute_scope": "CLAIM_OR_SERVICE_DENIAL",
            "eligibility_appeal": deadline(
                "NOT_APPLICABLE", None, "NONE", "SSA/CMS enrollment rules; not state CAO appeals"
            ),
            "aid_paid_pending": deadline(
                "NOT_APPLICABLE", None, "NONE", "Not applicable to Original Medicare claims"
            ),
            "internal_plan_appeal": deadline(
                "RECEIPT_DATE_PRESUMED_5D", 120, "DAYS", "42 CFR § 405.942", 5
            ),
            "external_review": deadline(
                "RECEIPT_DATE_PRESUMED_5D", 180, "DAYS", "42 CFR § 405.962 (QIC reconsideration)", 5
            ),
            "clock_notes": "RECEIPT_DATE_PRESUMED_5D under 42 CFR § 405.942(a) unless evidence rebuts presumption.",
        },
        "escalation_venue": {
            "primary_venue": "Medicare Administrative Contractor (MAC) / QIC / OMHA ALJ",
            "excludes_pid_external_review": False,
            "stages": [
                {
                    "level": "LEVEL_3_ALJ",
                    "venue_name": "Office of Medicare Hearings and Appeals (OMHA ALJ)",
                    "venue_type": "OMHA_ALJ",
                    "amount_in_controversy_usd": 200,
                    "deadline": deadline(
                        "RECEIPT_DATE_PRESUMED_5D", 60, "DAYS", "42 CFR Part 405 Subpart I", 5
                    ),
                },
                {
                    "level": "LEVEL_5_FEDERAL_COURT",
                    "venue_name": "U.S. District Court",
                    "venue_type": "FEDERAL_DISTRICT_COURT",
                    "amount_in_controversy_usd": 2000,
                    "deadline": deadline(
                        "RECEIPT_DATE_PRESUMED_5D",
                        60,
                        "DAYS",
                        "CMS CY 2027 Amount-in-Controversy Notice",
                        5,
                    ),
                },
            ],
        },
    },
    {
        "schema_version": "1.0.0",
        "snapshot_id": "pennie-2027-appeal-clocks",
        "program": "PENNIE",
        "rule_layer": "STATUTORY_AUTHORITY",
        "title": "Pennie Eligibility Appeals and PA Commercial External Review Clocks",
        "jurisdiction": "JOINT_FED_PA",
        "effective_date": "2027-01-01",
        "status": "ACTIVE",
        "verified_date": V,
        "authority_citation": "45 CFR §§ 155.500-155.555 (§ 155.520); 45 CFR § 147.136; 40 P.S. § 991.2164e (Act 146 of 2022)",
        "source_urls": [
            src(
                "https://ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-155/subpart-F/section-155.520",
                "FEDERAL_REGULATION",
                "eCFR / National Archives",
            ),
            src(
                "https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-147/subpart-A/section-147.136",
                "FEDERAL_REGULATION",
                "eCFR / National Archives",
            ),
            src(
                "https://www.palegis.us/statutes/consolidated/view-statute?SESSYR=2022&SESSIND=0&ACTNUM=0146.&SMTHLWIND=&CHPT=000.&SCTN=007.&SUBSCTN=000",
                "PRIMARY_STATUTE",
                "Pennsylvania General Assembly",
            ),
        ],
        "parameters": {"clock_basis": "FINAL_DETERMINATION_DATE"},
        "audit_notes": "Pennie eligibility appeals run 90 days from final determination; commercial insurer external review runs 4 months to PID.",
        "appeal_deadlines": {
            "dispute_scope": "BOTH",
            "eligibility_appeal": deadline(
                "FINAL_DETERMINATION_DATE", 90, "DAYS", "45 CFR § 155.520(b)"
            ),
            "aid_paid_pending": deadline(
                "NOT_APPLICABLE", None, "NONE", "Not applicable to carrier billing disputes"
            ),
            "internal_plan_appeal": deadline(
                "PLAN_DECISION_DATE", None, "DAYS", "Insurer adverse benefit determination notice"
            ),
            "external_review": deadline(
                "FINAL_DETERMINATION_DATE", 4, "MONTHS", "40 P.S. § 991.2164e (PA Act 146 of 2022)"
            ),
            "clock_notes": "FINAL_DETERMINATION_DATE for Pennie eligibility; 4 calendar months (month-end clamping) for PID external review.",
        },
        "escalation_venue": {
            "primary_venue": "Pennie Appeals Entity / PA Insurance Department (commercial external review)",
            "excludes_pid_external_review": False,
            "stages": [
                {
                    "level": "ELIGIBILITY_APPEAL",
                    "venue_name": "Pennie Appeals Entity",
                    "venue_type": "STATE_AGENCY",
                    "deadline": deadline(
                        "FINAL_DETERMINATION_DATE", 90, "DAYS", "45 CFR § 155.520(b)"
                    ),
                },
                {
                    "level": "COMMERCIAL_EXTERNAL_REVIEW",
                    "venue_name": "PA Insurance Department Independent Review Organization",
                    "venue_type": "STATE_REGULATOR",
                    "deadline": deadline(
                        "FINAL_DETERMINATION_DATE", 4, "MONTHS", "40 P.S. § 991.2164e"
                    ),
                },
            ],
        },
    },
]


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for rec in RECORDS:
        path = OUT / f"{rec['snapshot_id']}.json"
        write_canonical_atomic(path, rec)
        print(f"OK  {path.name}")
    print(f"\nWrote {len(RECORDS)} canonical 0600 snapshot records")


if __name__ == "__main__":
    main()
