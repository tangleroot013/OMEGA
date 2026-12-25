# Pennsylvania Public Health Insurance Briefing

As of December 25, 2026 (compiled for the bilbywilby daily GitHub briefing; verified against
primary statutory, regulatory, and agency sources)

Pennsylvania's public and publicly subsidized health insurance architecture centers on four
tracks—Medicaid / Medical Assistance (MA), CHIP, Medicare, and Pennie—and enters a structural
operational transition on January 1, 2027. That transition reflects federal reconciliation
provisions enacted under P.L. 119-21 (H.R. 1) [21], changes to federal marketplace subsidy
mechanics and reconciliation rules [16][22], and Pennsylvania Department of Human Services (DHS)
implementation schedules [1][2][3][4].

All factual claims carry inline numbered citations `[n]` resolving to primary government or
quasi-governmental sources in **Section 5**, verified on 2026-12-25.

## 1. Program Architecture, Eligibility Matrix, and Governance Boundaries

| Program | Administering Body | Enrollment Window | Core Eligibility & Statutory/Benefit Structure | Delivery, Network, and Billing Model |
|---|---|---|---|---|
| Medicaid / Medical Assistance (MA) | PA DHS (dhs.pa.gov/COMPASS) [1] | Year-round [1] | Income-based (including the 138% FPL adult expansion) plus categorical, disability, and long-term services pathways [18][19] | Managed care organizations (MCOs): Physical HealthChoices, Behavioral HealthChoices, and Community HealthChoices [18] |
| CHIP | PA DHS / state-regulated insurers [8] | Year-round [8] | Uninsured children and teens above MA income limits; free or sliding-scale premiums depending on FPL [8] | State-regulated insurer and MCO networks with pediatric benefit standards [8] |
| Medicare | CMS (Federal) [28] | Initial Enrollment Period (IEP), General Enrollment Period (GEP), Oct 15–Dec 7 (MA/PDP) [28] | Age 65+, qualifying disability, ESRD, or ALS [28] | Original Medicare (Parts A/B), Medicare Advantage (Part C), Medigap supplements, Part D drug coverage [28] |
| Pennie | PA Health Insurance Exchange Authority (PHIEA) [13] | Open Enrollment (Nov 1, 2026–Jan 15, 2027; Jan 1 cutoff originally Dec 15, extended to Dec 22, 2026; SEP rules apply) [13][14][17] | PA residents with qualifying citizenship/immigration status; APTC/CSR tied to income and statutory rules [12][16] | Individual ACA marketplace (Bronze, Silver, Gold, Platinum, Catastrophic) [16] |

### Structural Distinctions for Audit & Compliance Pipelines

* **Contract & Notice Surfaces:** Pennie and commercial plans operate on Summary of Benefits and
  Coverage (SBC) structures [23], rate-filing reviews, and federal/state external-review
  standards [20][26][27], whereas MA and CHIP enrollees navigate MCO formularies,
  prior-authorization rules, county/state fair hearings [24], and DHS notice workflows [5][6].
* **Federal vs. State Preemption:** Federal Medicare rules (CMS/Social Security Act Title XVIII)
  [28] and ERISA/ACA baselines (29 U.S.C., 45 CFR) [25][26][27] interact with Pennsylvania
  insurance and consumer-protection statutes (such as 40 P.S. § 991, Act 146 of 2022 /
  40 P.S. § 991.2164e [20], and Act 252 disclosures). Separating immutable statutory authorities
  from mutable annual thresholds prevents schema drift across annual audits.

## 2. Immediate and 2027 Operational Changes

### Medicaid / Medical Assistance (PA DHS)

* **Work and Community Engagement Rules (P.L. 119-21 / H.R. 1):** Scheduled to take effect
  January 1, 2027 for non-exempt Medicaid expansion adults (ages 19–64), targeting 80
  hours/month of qualifying work, training, or community engagement or a documented exemption
  [1][2][3][21]. PA DHS's six-month hold-harmless window phases operational enforcement prior
  to full adverse action/denials beginning July 1, 2027 [2][3][4].
* **Six-Month Redetermination Cycles:** Expansion adults transition from annual renewals to
  six-month redetermination intervals following their first 2027 renewal (or six months after
  post-January 1, 2027 approval), increasing document-turnover risk and missed-packet failure
  modes [1][4][6][11].
* **Retroactive Coverage Compression:** Effective January 1, 2027, retroactive eligibility
  windows tighten from up to three months to 1 month for Medicaid expansion adults (ages 19–64)
  and 2 months for other recipients, elevating prompt intake and presumptive/unpaid-bill triage
  [1][7][10][11].
* **Verification, Envelope Signals, and Outreach Hygiene:** Maintain current mailing, phone, and
  electronic contact records in COMPASS / myCOMPASS PA [5][6]. Renewal packets arrive in pink
  envelopes, and official DHS outreach relies on text (69217), automated calls
  (1-877-839-4782), and mail—making anti-phishing verification essential in consumer tooling
  [5][6].

### Pennie Marketplace

* **Subsidy Mechanics and Reconciliation Exposure:** Expiration of enhanced ACA premium tax
  credits alongside carrier rate revisions increases net out-of-pocket exposure for
  unsubsidized or cliff-adjacent households [12][13][16]. Under P.L. 119-21 reconciliation
  changes—including repeal of the APTC excess-repayment cap starting with tax year 2026
  reconciliation [21][22]—mid-year income underestimates carry sharper clawback risk.
* **Non-Citizen Financial-Help Restrictions:** Beginning January 1, 2027, Advance Premium Tax
  Credit (APTC) and Cost-Sharing Reduction (CSR) eligibility for lawfully present non-citizens
  narrows to lawful permanent residents (green card holders), Cuban/Haitian entrants, and COFA
  migrants [12][13][15], following prior federally funded MA restrictions effective
  October 1, 2026 [8][9].
* **Renewal Affirmation & SEP Discipline:** Passive auto-renewal is being phased out under H.R. 1
  rules, with pre-enrollment affirmation/verification phasing in for subsequent coverage years
  (beginning August 1, 2027 for 2028 coverage in PHIEA planning) [15][16]. Prior monthly
  ≤150% FPL subsidized Special Enrollment Period (SEP) pathways are no longer available under
  updated rules [15][16].

## 3. Mutable Thresholds vs. Stable Statutory Ledger (Data Hygiene)

| Layer | Examples | Update Cadence | Storage Guidance |
|---|---|---|---|
| Mutable Policy & Thresholds | FPL dollar cutoffs [18][19], OEP/SEP dates [13][14][17], hold-harmless end dates [2][3], MCO/carrier lists [1][18] | Annual / Semi-annual / Event-driven | Versioned JSON/YAML snapshots keyed by `effective_date` and `source_url` |
| Stable Statutory & Regulatory Citations | 40 P.S. § 991, 40 P.S. § 991.2164e (Act 146 of 2022) [20], 45 CFR Part 147 (§ 147.136) [26], 45 CFR Part 149 [27], 29 U.S.C. § 1132 [25], P.L. 119-21 [21] | Codified / Amendatory | Reference ledger with pinpoint sections and verification dates |

## 4. Repository, Manifest, and Termux Push Workflow (bilbywilby)

* **Canonical Markdown Target:** `briefings/pa-health-public/2026-12-25.md` with a rolling copy
  at `briefings/pa-health-public/latest.md` (regular file copy rather than a symlink when
  repository gates reject symlinks).
* **Cross-Artifact Sourcing Alignment:** Keep statutory citations synchronized across
  `py2027_rate_filing_specs.json`, `CHANGELOG_AUDIT_v1.0_v1.1.md`, and
  `documentation_hygiene.json`, and regenerate `MANIFEST.sha256` using LC_ALL=C byte sorting
  before committing.

```
bilbywilby/<repo>/
├── briefings/pa-health-public/
│   ├── 2026-12-25.md
│   └── latest.md
└── MANIFEST.sha256
```

```sh
set -euo pipefail
umask 077
REPO_DIR="$HOME/src/pa-health-briefings"
cd "$REPO_DIR"
cp -f briefings/pa-health-public/2026-12-25.md briefings/pa-health-public/latest.md
(LC_ALL=C find briefings -type f | LC_ALL=C sort | xargs sha256sum) > MANIFEST.sha256
chmod 0600 MANIFEST.sha256
git add briefings MANIFEST.sha256
git commit -m "chore(briefing): add PA public health insurance briefing for 2026-12-25"
git push
```

## 5. Sources & Verification Ledger (as of December 25, 2026)

| # | Source | URL |
|---|---|---|
| [1] | PA DHS — Changes Coming to Medicaid in Pennsylvania | https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-changes |
| [2] | PA DHS — Medicaid Toolkit (Work Requirements and Six-Month Renewals) | https://www.pa.gov/agencies/dhs/resources/medicaid/medicaid-toolkit |
| [3] | PA DHS — Shapiro Administration Opts In To Six-Month Hold Harmless Period | https://www.pa.gov/agencies/dhs/newsroom/shapiro-admin-opt-in-to-six-month-hold-harmless-to-help-medicaid |
| [4] | PA DHS — Be Ready, Stay Covered | https://www.pa.gov/agencies/dhs/newsroom/be-ready--stay-covered--shapiro-admin-medicaid-recipients-mainta |
| [5] | PA DHS — Helping Pennsylvanians Prepare for Major Federal Changes Coming to Medicaid (69217 / 877-839-4782) | https://www.pa.gov/agencies/dhs/newsroom/helping-pennsylvanians-prepare-for-major-federal-changes-to-medi |
| [6] | PA DHS — FAQ: Medicaid Changes | https://www.pa.gov/agencies/dhs/resources/medicaid/faq-medicaid-changes |
| [7] | PA DHS — Federal Cuts | https://www.pa.gov/agencies/dhs/resources/federal-cuts |
| [8] | PA DHS — Noncitizen Eligibility | https://www.pa.gov/agencies/dhs/resources/snap/noncitizen-eligibility |
| [9] | PA DHS Operations Memorandum #26-09-01 (Noncitizen Federally Funded MA Eligibility) | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/oim-pcs-and-ops-memos/ops-26-09-01-changes-for-noncitizen-federally-funded-ma-eligibility-hr1.pdf |
| [10] | PA DHS Medical Assistance Bulletin 99-26-08 | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/docs/publications/documents/forms-and-pubs-omap/mab2026100101.pdf |
| [11] | PA DHS HR1 Update Slides (MAAC) | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/about/dhs-information/documents/informationforadvocatesandstakeholders/maac/3-5-dhs-hr1-update-slides.pdf |
| [12] | Pennie — What's New | https://pennie.com/whatsnew |
| [13] | PHIEA — Pennie 2027 Open Enrollment Deadline Notice | https://agency.pennie.com/pennies-2027-open-enrollment-period-deadline-is-approaching-december-15th-is-the-final-day-to-enroll-in-a-high-quality-health-plan-starting-new-years-day |
| [14] | PHIEA — Open Enrollment Deadline Extended Until December 22 | https://agency.pennie.com/pennies-open-enrollment-deadline-has-been-extended-for-2027-coverage-until-december-22 |
| [15] | PHIEA — April 2026 Pennie Advisory Council Meeting Deck | https://agency.pennie.com/wp-content/uploads/2026/04/April-2026-Pennie-Advisory-Council-Meeting-Final-Deck.pdf |
| [16] | PHIEA — August 2025 Pennie Board of Directors Meeting Deck | https://agency.pennie.com/wp-content/uploads/2025/08/August-2025-Pennie-Board-of-Directors-Meeting-Deck.pdf |
| [17] | Pennsylvania Health Law Project — Pennie Open Enrollment: What's Changing for 2027 Coverage | https://www.phlp.org/en/news/pennie-open-enrollment-what-s-changing-for-2027-coverage |
| [18] | PA HealthChoices | https://www.healthchoices.pa.gov |
| [19] | PA DHS — Medicaid Expansion Report Updates | https://www.pa.gov/content/dam/copapwp-pagov/en/dhs/documents/services/assistance/documents/Medicaid%20Expansion%20Report%20Updates.pdf |
| [20] | PA General Assembly — Consolidated Statutes / Act 146 of 2022 (40 P.S. § 991.2164e) | https://www.palegis.us/statutes/consolidated/view-statute?SESSYR=2022&SESSIND=0&ACTNUM=0146.&SMTHLWIND=&CHPT=000.&SCTN=007.&SUBSCTN=000 |
| [21] | GovInfo — Public Law 119-21 (H.R. 1), July 4, 2025 | https://www.govinfo.gov/link/plaw/119/public/21 |
| [22] | IRS — Repayment caps eliminated for excess advance payments of the Premium Tax Credit (tax year 2026) | https://irs.gov/tax-professionals/eitc-central/repayment-caps-eliminated-for-excess-advance-payments-of-the-premium-tax-credit |
| [23] | CMS — Summary of Benefits & Coverage & Uniform Glossary | https://cms.gov/marketplace/health-plans-issuers/summary-benefits-coverage |
| [24] | PA DHS — Hearings and Appeals (fair hearings) | https://pa.gov/agencies/dhs/resources/hearings-and-appeals |
| [25] | U.S. House Office of the Law Revision Counsel — 29 U.S.C. § 1132 (ERISA civil enforcement) | https://uscode.house.gov/view.xhtml?req=(title:29+section:1132+edition:prelim) |
| [26] | eCFR — 45 CFR § 147.136 (internal claims and appeals and external review processes) | https://www.ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-147/subpart-A/section-147.136 |
| [27] | eCFR — 45 CFR Part 149 (No Surprises Act consumer protections) | https://ecfr.gov/current/title-45/subtitle-A/subchapter-B/part-149 |
| [28] | Medicare.gov / CMS — Joining a Health or Drug Plan (IEP, GEP, Oct 15–Dec 7) | https://medicare.gov/joining-a-health-or-drug-plan |
