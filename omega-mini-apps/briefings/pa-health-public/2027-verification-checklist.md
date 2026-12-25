# 2027 Statutory & Regulatory Verification Checklist: Pennsylvania Public Health Programs

As of December 25, 2026 (bilbywilby daily GitHub briefing; every authority pinned to an approved primary source in `data-pond/primary_sources.json`)

Use this checklist to audit rule engines, compliance ledgers, and briefing snapshots across
Medicaid / Medical Assistance (MA), CHIP, Medicare, and Pennie. Federal reconciliation rules
(P.L. 119-21 / H.R. 1), CMS rulemaking, and Pennsylvania guidance evolve on staggered effective
dates—verify both the underlying authority and the active snapshot date before locking any
threshold.

## 1. Side-by-Side Comparison Matrix (Rule Authorities & 2027 Anchors)

| Verification Domain | Medicaid / Medical Assistance (MA) | CHIP | Medicare | Pennie (ACA Marketplace) |
|---|---|---|---|---|
| Primary Federal / State Authorities | Social Security Act Title XIX; P.L. 119-21 (H.R. 1) [PS-030]; PA DHS program bulletins & ops memos [PS-009][PS-010][PS-011] | Social Security Act Title XXI; PA CHIP statutory & DHS eligibility rules [PS-017][PS-020] | Social Security Act Title XVIII; IRA of 2022 Part D codification [PS-040]; CMS CY 2027 final rule (CMS-4208-F3 / CMS-4212-F) [PS-041] | ACA / IRC § 36B framework; P.L. 119-21 reconciliation & APTC/repayment changes [PS-027][PS-030]; PHIEA exchange authority [PS-024] |
| 2027 Effective-Date Anchors | Jan 1, 2027 launch for work/community engagement & 6-month expansion renewal cycle; 6-month hold harmless through June 30, 2027 (enforcement July 1, 2027); compressed retroactive windows [PS-001][PS-003][PS-010] | Jan 1, 2027 participating insurer CHIP rate updates layered atop 2026 FPIG/income charts [PS-017] | CY 2027 MA/Part D rules & electronic prior-authorization readiness starting Jan 1, 2027; Part D redesign codification [PS-041][PS-045] | Jan 1, 2027 non-citizen APTC/CSR narrowing & tax-year 2026 reconciliation rules [PS-021][PS-027]; OEP window checks [PS-014][PS-023] |
| Key Audit Failure Modes | Treating Jan 1 work-rule start as immediate termination; applying 3-month retroactive window post-cutover | Hardcoding prior-year premium tiers or missing MA-referral spillover at lower FPL bands | Confusing IRA program instructions with codified CY 2027 CFR text; omitting citizenship/status checks | Using pre-2027 non-citizen subsidy rules or assuming a repayment cap still shields mid-year income underestimates |
| Primary Verification Surfaces | PA DHS Medicaid Changes [PS-001] | PA DHS CHIP Eligibility [PS-017] | CMS CY 2027 MA & Part D Final Rule / Medicare.gov [PS-041][PS-045] | Pennie What's New [PS-021] |

## 2. Program-by-Program Verification Checklist

### 2.1 Pennsylvania Medicaid / Medical Assistance (MA)

* [ ] **Statutory & Memo Pinning:** Confirm federal reconciliation provisions (P.L. 119-21) [PS-030] are paired with current PA DHS operational memos, Medical Assistance Bulletins, and PA DHS Medicaid Changes [PS-001][PS-009][PS-010][PS-011] rather than relying solely on secondary summaries.
* [ ] **Work & Community Engagement State Machine:** Verify non-exempt expansion adult logic (ages 19–64), exemption flags (caregivers of children under 14, disability, pregnancy/postpartum, medical frailty/SUD), and the hold-harmless vs. enforcement split (Jan 1, 2027 start; full denials/disenrollments beginning July 1, 2027) [PS-001][PS-002][PS-003].
* [ ] **Renewal Cadence Mapping:** Confirm expansion adults stay on their existing cycle until their first 2027 renewal, then transition to six-month redeterminations [PS-001][PS-004][PS-006].
* [ ] **Retroactive Coverage Cutover:** Verify application-date logic compresses retroactive windows after Jan 1, 2027 (1 month for expansion adults 19–64; 2 months for other recipients) [PS-010][PS-011].
* [ ] **Cross-Border / Billing Guardrails:** Separate MA managed-care notice/fair-hearing rules [PS-015] from commercial/ERISA external-review citations (45 CFR § 147.136 [PS-034], 29 U.S.C. § 1132 [PS-039]) and PA insurance statutes (40 P.S. § 991 [PS-043]).

### 2.2 Pennsylvania CHIP

* [ ] **Income & Referral Boundary:** Confirm under-19 eligibility, PA residency, uninsured/non-MA status, and automated referral routing to Medical Assistance when household income falls below CHIP floors [PS-017][PS-020].
* [ ] **Effective-Date Segregation:** Separate 2026 Federal Poverty Income Guidelines (FPIG) / CHIP income charts from January 1, 2027 participating insurer CHIP rate tables [PS-017][PS-019].
* [ ] **Benefit & Cost-Sharing Scope:** Verify free vs. sliding-scale premium tiers and pediatric/dental/vision/Rx inclusions against the active DHS chart [PS-017][PS-018].

### 2.3 Medicare (Parts A, B, C, and D)

* [ ] **Rulemaking & Docket Check:** Cross-check CMS-4208-F3 / CMS-4212-F (CMS CY 2027 Final Rule) for Star Ratings measure removals, SSBCI cannabis/eligibility rules, and deregulation changes [PS-041].
* [ ] **IRA Part D Codification:** Confirm Part D redesign mechanics (elimination of coverage gap, reduced out-of-pocket threshold, catastrophic cost-sharing removal, Manufacturer Discount Program) are cited as codified 2027 rules rather than expired temporary instructions [PS-040][PS-041].
* [ ] **2027 Beneficiary & Ops Updates:** Validate electronic prior-authorization readiness starting Jan 1, 2027, Medicare.gov identity-proofing options (ID.me, CLEARme.com, Login.gov), and qualifying status rules (U.S. citizen/national, LPR, Cuban/Haitian entrant, COFA migrant) [PS-041][PS-045].
* [ ] **Window Metadata:** Distinguish Annual Enrollment (Oct 15–Dec 7) from IEP/GEP and SEP triggers [PS-045].

### 2.4 Pennie (Pennsylvania ACA Marketplace)

* [ ] **Non-Citizen Financial-Help Rules:** Verify APTC/CSR eligibility narrows on Jan 1, 2027 to the three enumerated non-citizen groups (Lawful Permanent Residents, Cuban/Haitian entrants, COFA migrants), with non-qualifying lawfully present applicants routed to full-price plans [PS-021][PS-024].
* [ ] **Reconciliation & Clawback Logic:** Confirm mid-year income-reporting prompts and removal of prior repayment-cap protections against IRS/Treasury tax-year 2026 reconciliation rules [PS-027].
* [ ] **Enrollment Cutoff Audit:** Record exact Open Enrollment and coverage-start cutoffs (including PHIEA deadline extensions and SEP eligibility rules) with a `retrieved_at` timestamp so stale "passed deadline" notes do not persist [PS-014][PS-022][PS-023].

## 3. Appeal, Fair Hearing, and External Review Deadlines (Side-by-Side)

| Dimension | Pennsylvania Medicaid / MA | Pennsylvania CHIP | Medicare (Original & Advantage) | Pennie (PA ACA Marketplace) |
|---|---|---|---|---|
| Eligibility / Enrollment Appeal (Agency Level) | 30 days from written CAO/DHS notice (55 Pa. Code § 275.3(b)); 60 days if no written notice or agency failed to act; 6 months if required notice/appeal rights omitted or agency error [PS-015]. | 30 days from written CAO/DHS notice (55 Pa. Code § 275.3(b)), same 60-day / 6-month exceptions [PS-015][PS-017]. | N/A (SSA/CMS enrollment rules). | 90 days from Pennie's final eligibility determination (45 CFR §§ 155.500–155.555, § 155.520) [PS-026]. |
| Continuing Benefits Pending Appeal | 15-day aid-paid-pending cutoff proxy (55 Pa. Code § 275.4 / 42 CFR § 431.230); verify the notice's exact instruction. | Follow DHS/MCO adverse-action notice rules. | MA: separate fast-track notice rules for inpatient/SNF/HHA discharges. | Not applicable to carrier billing disputes. |
| Missed-Paperwork Reopening | 90 days after coverage ends for missed renewal form (42 CFR § 435.916(a)(3)(iii)); not for eligibility-based denials. | Follows PA DHS Medicaid & CHIP renewal reconsideration procedures. | N/A (SEP or GEP). | N/A (SEP or appeal within 90 days if Pennie erred). |
| Internal Appeal / Grievance | Filed with member's MCO per denial notice (standard or expedited). | Filed with member's CHIP insurer/MCO per denial notice. | Original Medicare: 120 days from receipt to MAC (42 CFR § 405.942; receipt presumed 5 days after notice date). MA: 30d pre-service / 60d payment / 7d Part B drugs / 72h fast appeal. | Filed with health plan/insurer first; exact window varies by insurer notice. |
| External Review / Independent Review | External Grievance Review Process (MCO/state) for medical-necessity denials—**not** the PID commercial portal. | External Grievance Review Process (MCO/state)—**not** the PID commercial portal. | Original Medicare Level 2: 180 days from receipt of MAC decision to QIC (42 CFR § 405.962). MA Level 2: auto-forward to IRE. | 4 months from Final Adverse Benefit Determination Letter to PA Insurance Department (40 P.S. § 991.2164e / Act 146 of 2022) [PS-042]; IRO standard decision 45 days, expedited 72 hours. |
| Hearing / Judicial Review | DHS BHA fair hearing; 30 days from Adjudication and Order to PA Commonwealth Court. | DHS BHA fair hearing where applicable; 30 days from final order to Commonwealth Court. | Level 3 ALJ: 60 days, $200 AIC (2026 & 2027). Level 4 MAC Council: 60 days. Level 5 Federal District Court: 60 days, **$2,000 AIC on/after Jan 1, 2027** (up from $1,960 in 2026). | Cannot appeal insurer billing invoices or federal APTC tax reconciliation to Pennie; judicial review follows PA administrative/court timelines. |

### Key Clock Traps to Watch in 2027

* **Notice Date vs. Receipt Date:** PA DHS/CAO appeals (30 days / 15-day aid-paid-pending proxy) run from the written notice date [PS-015]; Original Medicare (120 / 180 / 60 days) runs from receipt, presumed 5 calendar days after notice date under 42 CFR § 405.942 unless rebutted.
* **MA/CHIP vs. Commercial External Review Portal:** Never route PA Medicaid or CHIP medical-necessity denials into the PID 4-month Independent External Review portal; PID excludes Medicaid and CHIP and directs those enrollees to the External Grievance Review Process via their MCO [PS-015][PS-042].
* **2027 Federal Court Threshold:** Medicare Level 5 judicial review requests filed on or after January 1, 2027 require $2,000 in controversy (up from $1,960 in 2026); Level 3 ALJ remains $200.
* **Affidavit Exception in PA:** Beyond 6 months from a CAO action/failure to act, PA still permits a written MA/CHIP appeal with a signed affidavit attesting to lack of knowledge of appeal rights, good faith, belief the CAO was resolving the issue, and belief the CAO erred (55 Pa. Code § 275.3(b)).

## 4. Automated Validation & Release / Manifest Gate Checks

* [ ] **Provenance Fields:** Every mutable threshold entry includes `effective_date`, `program`, `authority_url`, and `verified_date` (enforced by `scripts/validate_pa_health_snapshots.py`; never use unpinned `45 CFR § 155.1025` for external review).
* [ ] **Schema + Semantic Gate:** Run `python3 scripts/validate_pa_health_snapshots.py --today 2026-12-25` over `snapshots/` (9 canonical records) and `python3 -m unittest test_pa_appeal_deadlines.py -v` (15 clock/venue/AIC tests).
* [ ] **No Symlink Drift:** Keep rolling copies (such as `latest.md`) as regular 0600 files if repository hooks forbid symlinks.
* [ ] **Deterministic Ledger:** Regenerate `MANIFEST.sha256` with LC_ALL=C sorting via `run_termux_gate.sh` and verify checksums before committing snapshots.

## 5. Primary Source Ledger (APA 7th-edition IDs in `data-pond/primary_sources.json`)

| ID | Authority | URL |
|---|---|---|
| PS-001 | PA DHS — Changes Coming to Medicaid in Pennsylvania | https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-changes |
| PS-002 | PA DHS — Medicaid Toolkit | https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-toolkit |
| PS-003 | PA DHS — Six-Month Hold Harmless Opt-In | https://www.pa.gov/agencies/dhs/newsroom/shapiro-admin-opt-in-to-six-month-hold-harmless-to-help-medicaid |
| PS-004 | PA DHS — Be Ready, Stay Covered | https://www.pa.gov/agencies/dhs/newsroom/be-ready--stay-covered--shapiro-admin-medicaid-recipients-mainta |
| PS-006 | PA DHS — FAQ: Medicaid Changes | https://www.pa.gov/agencies/dhs/resources/medicaid/faq-medicaid-changes |
| PS-009 | PA DHS Ops Memo #26-09-01 | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/oim-pcs-and-ops-memos/ops-26-09-01-changes-for-noncitizen-federally-funded-ma-eligibility-hr1.pdf |
| PS-010 | PA DHS MA Bulletin 99-26-08 | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/documents/forms-and-pubs-omap/mab2026100101.pdf |
| PS-011 | PA DHS HR1 Update Slides (MAAC) | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/about/dhs-information/documents/informationforadvocatesandstakeholders/maac/3-5-dhs-hr1-update-slides.pdf |
| PS-014 | PA DHS — Medicaid and CHIP Recipient Communications | https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-chip-renewals/medicaid-chip-recipient-communications |
| PS-015 | PA DHS — Hearings and Appeals | https://pa.gov/agencies/dhs/resources/hearings-and-appeals |
| PS-017 | PA DHS — CHIP Eligibility and Benefits | https://www.pa.gov/agencies/dhs/resources/chip/eligibility-and-benefits |
| PS-020 | CMS — CHIP Eligibility and Enrollment | https://medicaid.gov/chip/chip-eligibility-enrollment |
| PS-021 | Pennie — What's New | https://pennie.com/whatsnew |
| PS-022 | PHIEA — 2027 Open Enrollment Deadline Notice (Dec 15) | https://agency.pennie.com/pennies-2027-open-enrollment-period-deadline-is-approaching-december-15th-is-the-final-day-to-enroll-in-a-high-quality-health-plan-starting-new-years-day |
| PS-023 | PHIEA — Open Enrollment Extended to Dec 22 | https://agency.pennie.com/pennies-open-enrollment-deadline-has-been-extended-for-2027-coverage-until-december-22 |
| PS-024 | PHIEA — April 2026 Advisory Council Deck | https://agency.pennie.com/wp-content/uploads/2026/04/April-2026-Pennie-Advisory-Council-Meeting-Final-Deck.pdf |
| PS-027 | IRS — Repayment Caps Eliminated for Excess APTC | https://irs.gov/tax-professionals/eitc-central/repayment-caps-eliminated-for-excess-advance-payments-of-the-premium-tax-credit |
| PS-030 | GovInfo — P.L. 119-21 (H.R. 1) | https://www.govinfo.gov/link/plaw/119/public/21 |
| PS-034 | eCFR — 45 CFR § 147.136 | https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-147/subpart-A/section-147.136 |
| PS-039 | U.S. Code — 29 U.S.C. § 1132 | https://uscode.house.gov/view.xhtml?req=(title:29+section:1132+edition:prelim) |
| PS-040 | IRS — Section 501(r) Requirements | https://irs.gov/charities-non-profits/charitable-organizations/requirements-for-501c3-hospitals-under-the-affordable-care-act-section-501r |
| PS-041 | CMS — Medicare & You 2027 | https://medicare.gov/pubs/pdf/10050-medicare-and-you.pdf |
| PS-042 | PA General Assembly — Act 146 of 2022 (40 P.S. § 991.2164e) | https://www.palegis.us/statutes/consolidated/view-statute?SESSYR=2022&SESSIND=0&ACTNUM=0146.&SMTHLWIND=&CHPT=000.&SCTN=007.&SUBSCTN=000 |
| PS-043 | PA General Assembly — Title 40 Insurance | https://www.legis.state.pa.us/WU01/LI/LI/CT/HTM/40/40.HTM |
| PS-045 | Medicare.gov — Joining a Health or Drug Plan | https://medicare.gov/joining-a-health-or-drug-plan |
| ADD-1 | Pennsylvania Code & Bulletin — Title 55, Chapter 275 (§ 275.3) | https://pacodeandbulletin.gov/Display/pacode?d=reduce&file=/secure/pacode/data/055/chapter275/subchapAtoc.html |
| ADD-2 | eCFR — 42 CFR § 405.942 (120 days; 5-day receipt presumption) | https://ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-405/subpart-I/subject-group-ECFRb9598276d36c135/section-405.942 |
| ADD-3 | eCFR — 42 CFR § 405.962 (QIC reconsideration timeframe) | https://ecfr.gov/current/title-42/chapter-IV/subchapter-B/part-405/subpart-I/section-405.962 |
| ADD-4 | eCFR — 42 CFR § 435.916 (90-day renewal reconsideration) | https://ecfr.gov/current/title-42/chapter-IV/subchapter-C/part-435/subpart-J/subject-group-ECFR0717d3fdf4a090c/section-435.916 |
| ADD-5 | eCFR — 45 CFR § 155.520 (90-day Exchange appeal) | https://ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-155/subpart-F/section-155.520 |
| ADD-6 | CMS — Federal District Court Review (2027 AIC $2,000) | https://cms.gov/medicare/appeals-and-grievances/mmcag/fed |
| ADD-7 | CMS — OMHA ALJ Hearing (2027 AIC $200) | https://cms.gov/Medicare/Appeals-and-Grievances/OrgMedFFSAppeals/OMHA-ALJ-Hearing |

> `ADD-*` entries are primary authorities added to the data pond catalog in this release (see `data-pond/primary_sources.json` IDs `PS-055`–`PS-061`).
