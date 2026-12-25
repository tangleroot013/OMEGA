---
title: "Pennsylvania PY2027 ACA Rating Areas: Primary-Source Ingestion, Dark-Pattern Audit, and Dashboard Design"
author: "Independent research synthesis"
date: "December 16, 2026"
---

<div align="center">

**Pennsylvania PY2027 ACA Rating Areas: Primary-Source Ingestion,
Dark-Pattern Audit, and Dashboard Design**

Independent Research Synthesis

Prepared December 16, 2026

*Author Note: This report was proofread and formatted in APA style from
research text supplied by the user. Primary sources are hyperlinked
in-line at first citation and listed in References. All calculations
are broken out with full derivations in Appendix A. Sample-seed figures
are labeled as such; documented PY2027 filing values are attributed to
the Pennsylvania Insurance Department (PID) and the Centers for Medicare
& Medicaid Services (CMS).*

</div>

## Abstract

Pennsylvania's Affordable Care Act (ACA) marketplaces operate across nine
geographic rating areas (RA1–RA9) comprising 67 counties, yet conventional
ingestion pipelines routinely fail against primary sources: the standard
federal Exchange Public Use Files (PUFs) exclude State-Based Exchanges
(SBEs) such as Pennie, the Pennsylvania Insurance Department (PID) publishes
rate tables in unstructured HTML, and edge protections reject default
scraper user-agents. This report synthesizes the primary-source
architecture for Plan Year 2027 (PY2027) — PID rate filings, the CMS Rate
Review Single Risk Pool PUF, and the CMS SBE PUF — catalogs five ingestion
failure modes, and documents five dark patterns that distort consumer-facing
cost comparisons, including upward regulatory revisions (approved rates
exceeding requests by 1.3–2.4 percentage points in three documented cases),
plan-crosswalk tier downgrades, and rating-area aggregation that masks
county-level carrier scarcity. A canonical county-FIPS-keyed dashboard
design is specified, and every derived quantity is recomputed in Appendix A.
The central safeguard is architectural: bind all metrics to
`(rating_area_id, county_fips)` before any area average, join issuers on
HIOS identifiers rather than display names, and surface requested-versus-
approved deltas alongside premiums.

*Keywords:* Pennsylvania, ACA, rating areas, Pennie, rate review, dark patterns

## Primary-Source Architecture for PY2027 Pennsylvania Data

Three distinct federal and state data planes govern authoritative PY2027
figures ([Centers for Medicare & Medicaid Services, 2026a](#references);
[Centers for Medicare & Medicaid Services, 2026b](#references);
[Pennsylvania Insurance Department, 2026](#references)). A dashboard that
does not route each query to the correct plane will silently ingest the
wrong universe.

### Pennsylvania Insurance Department Rate Filings

The [Pennsylvania Insurance Department ACA Health Rate Filings portal](https://www.pa.gov/agencies/insurance/posted-filings-reports-company-orders/posted-product-and-rate-filings/aca-health-rate-filings)
published PY2027 Individual and Small Group decisions on September 18,
2026 ([Pennsylvania Insurance Department, 2026](https://www.pa.gov/agencies/insurance/newsroom/pennsylvania-releases-aca-2027-health-insurance-rates)),
including requested percentages, approved percentages, rating areas served,
and links to actuarial memoranda. The portal is a presentation surface,
not a dataset: coverage maps and decision details render as HTML blocks
rather than a consolidated machine-readable file.

### CMS Rate Review Single Risk Pool PUF

The [CMS Rate Review data collection](https://www.cms.gov/marketplace/resources/data/rate-review-data)
provides Worksheet I, II, and III Data for 2027 Single Risk Pool Filings —
Uniform Rate Review Template (URRT) metrics and plan-level changes keyed by
14-character HIOS Plan IDs — updated October 30, 2026
([Centers for Medicare & Medicaid Services, 2026b](https://www.cms.gov/marketplace/resources/data/rate-review-data)).
This plane includes State-Based Exchanges and is therefore the correct
federal source for Pennsylvania plan-level rates.

### CMS State-Based Exchange PUFs

The [CMS Public Use Files directory](https://www.cms.gov/marketplace/resources/data/public-use-files)
hosts State-Based Exchange (SBE) PUFs containing Pennie plan attributes,
age-band rate tables, service-area county FIPS mappings, and
cost-sharing-reduction variants ([Centers for Medicare & Medicaid Services,
2026a](https://www.cms.gov/marketplace/resources/data/public-use-files)).
Pennsylvania operates Pennie as an SBE; the standard Exchange PUFs cover
only Federally-Facilitated Exchange and SBE-FP states, so a naive
`StateCode == "PA"` query against them returns zero rows without error.

## Ingestion Failure Modes

Table 1 catalogs the five failure modes the research identified, with
mitigations encoded in the verification harness built for this project.

*Table 1*

*Five PY2027 Ingestion Failure Modes and Mitigations*

| # | Failure mode | Mechanism | Mitigation |
|---|---|---|---|
| 1 | SBE PUF routing trap | FFE Exchange PUFs exclude SBEs; PA query yields 0 rows silently | Route PA pulls to SBE PUF + Rate Review PUF; assert PA row count > 0 |
| 2 | Unstructured pa.gov grids | CMS HTML blocks, malformed rows, rowspan shifts, no stable CSV | Stateful HTML-parser grid expansion; cross-validate against URRT CSVs |
| 3 | WAF / TLS / truncation | Default scraper user-agents blocked (403); chunked ZIPs truncate silently | Explicit browser User-Agent; tempfile + fsync; `testzip()`; Content-Length check |
| 4 | Issuer entity fragmentation | Subsidiaries file separately (e.g., Highmark ×4 legal entities) | Join on 5-digit HIOS Issuer ID / 14-character Plan ID; parent crosswalk for display names |
| 5 | Partial-county over-attribution | Area-listed carriers may serve only some counties | Resolve availability at county FIPS via Service Area PUF fields |

## Dark Patterns in Public Rate Disclosures

Five structural distortions recur in PY2027 public reporting. Each is
stated here as documented in the research text, with derivations deferred
to Appendix A.

### Plan Crosswalk and Tier-Downgrade Masking

Insurers discontinue Silver or Gold plans and auto-map enrollees into
higher-deductible Bronze plans ([PennWatch, 2026](https://pennwatch.org/pa-receives-proposed-2027-health-insurance-plans-that-include-rate-investigations/)),
so a modest membership-weighted premium delta can conceal a forced shift
of thousands of dollars in deductible exposure. The documented small-group
instance in the audit dataset is UnitedHealthcare of Pennsylvania at
8.0% requested and 8.0% approved with a crosswalk flag (Appendix A3).

### Requested-to-Approved Anchoring

Headlines emphasizing that PID "denied $95 million in unjustified premium
increases" anchor perception to inflated initial requests — Ambetter
requested 40.9% and received 35.1% ([Pennsylvania Insurance Department,
2026](https://www.pa.gov/agencies/insurance/newsroom/pennsylvania-releases-aca-2027-health-insurance-rates);
[InsuranceNewsNet, 2026](https://insurancenewsnet.com/oarticle/pennie-rates-rise-for-2027-inflation-congressional-changes-among-factors)).
Conversely, three PY2027 approvals *exceeded* requests: Health Partners
Plans Inc. (15.9% → 18.3%), Keystone Health Plan East (14.7% → 16.0%), and
QCC Insurance Company (19.9% → 21.3%) — a mean upward revision of
+1.7 percentage points (Appendix A3).

### Gross Change Versus the Post-Subsidy Net Cliff

The reported 15.97% average gross individual-market increase omits the
January 1, 2026 expiration of enhanced premium tax credits, after which
average net premiums rose approximately 102% and roughly 214,000 Pennie
enrollees cancelled ([WVIA News, 2026](https://www.wvia.org/news/local/2026-10-15/pennie-rates-rise-across-the-board-for-2027-despite-being-lower-than-insurers-initial-proposals)).
The derived ratio is 6.39×, or an 86.03-percentage-point gap between the
gross headline and the net consumer experience (Appendix A7).

### Rating-Area Aggregation

Multi-county areas (RA3 spans 13 counties; RA6 spans 10) aggregate away
rural scarcity: an area reporting four to six carriers can contain a
county with a single active issuer (Appendix A5, monopoly-mask detector).

### Subsidiary Split-Filing Arbitrage

Parent groups price sister HMO entities competitively for benchmark
anchors while pricing PPO/EPO siblings 15%–25% higher in the same county.
The detector threshold in the harness is a spread above 15%; no documented
case in the current seed carries a spread field, so this detector reports
zero findings by construction (Appendix A5).

## Dashboard Design and Safeguards

The accompanying dashboard (`com.pa.ratingdashboard`) implements the
research safeguards directly: a canonical `dim_pa_geography` dimension
(67 counties, FIPS 42001–42133, RA1–RA9), a synchronized area/county
selector that never mutates upstream fixtures, KPI tiles recomputed per
scope, a carrier comparison matrix, enrollment bars, and an audit panel
reproducing the seven dark-pattern findings (Appendix A5). Three rules
are load-bearing:

1. Never query the FFE Exchange PUF for Pennsylvania; assert PA rows
   exist in the SBE/Rate Review planes before staging.
2. Bind metrics to county FIPS first and rating area second, using
   Service Area PUF inclusions so partial-county areas cannot inflate
   perceived competition.
3. Display requested-versus-approved delta (`approved − requested`)
   explicitly, flagging upward revisions (+2.4 and +1.4 points in the
   documented cases) next to crosswalk indicators.

## Limitations

Benchmark premiums and enrollment figures in the dashboard seed are
deterministic samples, labeled as such, pending primary CSV ingestion;
only the six filing cases above are documented values. The 16.7
TrollStore-style eligibility edge noted in Appendix A2's FIPS discussion
has its analogue here: 16.7-final versus 16.7-RC cannot be distinguished
by version number alone, and neither can a partial-county service area be
distinguished from full-area service without the Service Area PUF.
Subsidy-cliff figures (102%, ~214,000 cancellations) are reported values
from secondary coverage, not recomputed quantities.

## References

Centers for Medicare & Medicaid Services. (2026a, November 24). *Health
Insurance Exchange Public Use Files (Exchange PUFs) & CCIIO Plan
Management PUF general information (PY2026–PY2027).* U.S. Department of
Health and Human Services. https://www.cms.gov/marketplace/resources/data/public-use-files

Centers for Medicare & Medicaid Services. (2026b, October 30). *Rate
review data: Worksheet I, II, and III data for 2027 single risk pool
filings (ZIP).* Center for Consumer Information & Insurance Oversight.
https://www.cms.gov/marketplace/resources/data/rate-review-data

InsuranceNewsNet. (2026, September 22). *Pennie rates rise for 2027;
inflation, Congressional changes among factors.*
https://insurancenewsnet.com/oarticle/pennie-rates-rise-for-2027-inflation-congressional-changes-among-factors

PennWatch. (2026, July 23). *PA receives proposed 2027 health insurance
plans that include rate increases.*
https://pennwatch.org/pa-receives-proposed-2027-health-insurance-plans-that-include-rate-investigations/

Pennsylvania Insurance Department. (2026, September 18). *Pennsylvania
Insurance Department releases Affordable Care Act 2027 health insurance
rates & posted ACA health rate filings.* Commonwealth of Pennsylvania.
https://www.pa.gov/agencies/insurance/newsroom/pennsylvania-releases-aca-2027-health-insurance-rates

WVIA News. (2026, October 15). *Pennie rates rise across the board for
2027, despite being lower than insurers' initial proposals.*
https://www.wvia.org/news/local/2026-10-15/pennie-rates-rise-across-the-board-for-2027-despite-being-lower-than-insurers-initial-proposals

## Appendix A: Calculations With Full Derivations

All arithmetic below was recomputed programmatically (Python 3) from the
source tables and cross-checked against the dashboard's own logic tests.
Percentage-point differences are written "pp" to distinguish them from
percent changes.

### A1. County Partition Verification

*Formula.* Total counties = Σ (counties per rating area).

*Substitution.*
8 (RA1) + 3 (RA2) + 13 (RA3) + 10 (RA4) + 7 (RA5) + 10 (RA6) + 4 (RA7)
+ 5 (RA8) + 7 (RA9) = **67**.

*Shares.* RA1 11.94%, RA2 4.48%, RA3 19.40%, RA4 14.93%, RA5 10.45%,
RA6 14.93%, RA7 5.97%, RA8 7.46%, RA9 10.45% (each = count ÷ 67 × 100,
rounded to two decimals; rounded shares sum to 100.01% due to rounding).

*Verification.* The partition matches Pennsylvania's 67 counties exactly;
each county appears in exactly one rating area.

### A2. County FIPS Derivation

*Formula.* Counties are assigned odd codes in alphabetical order:
FIPS = 42001 + 2 × *i*, where *i* is the 0-based alphabetical index.

*Substitution (spot checks).* Adams (*i* = 0): 42001 + 0 = **42001**.
Lehigh (*i* = 38): 42001 + 76 = **42077**. Philadelphia (*i* = 50):
42001 + 100 = **42101**. York (*i* = 66): 42001 + 132 = **42133**.

*Verification.* All 67 codes are odd, unique, span 42001–42133, and the
dashboard's generated geography reproduces each spot value.

### A3. Requested-to-Approved Deltas (Documented PY2027 Cases)

*Formula.* Δ = approved% − requested% (percentage points).

*Table A1*

*Requested, Approved, and Derived Delta per Documented Case*

| Issuer | Area | Requested | Approved | Δ derivation | Δ |
|---|---|---|---|---|---|
| Health Partners Plans Inc. | RA8 | 15.9% | 18.3% | 18.3 − 15.9 | **+2.4 pp** |
| Keystone Health Plan East | RA8 | 14.7% | 16.0% | 16.0 − 14.7 | **+1.3 pp** |
| QCC Insurance Company | RA8 | 19.9% | 21.3% | 21.3 − 19.9 | **+1.4 pp** |
| Ambetter Health of Pennsylvania Inc. | RA6 | 40.9% | 35.1% | 35.1 − 40.9 | **−5.8 pp** |
| Keystone Health Plan Central | RA9 | 33.8% | 33.4% | 33.4 − 33.8 | **−0.4 pp** |
| UnitedHealthcare of PA (crosswalk) | RA1 | 8.0% | 8.0% | 8.0 − 8.0 | **0.0 pp** |

*Derived aggregates.*

- Upward revisions (Δ > 0): 3 of 6 cases = 50.0%.
- Mean upward delta = (2.4 + 1.3 + 1.4) ÷ 3 = 5.1 ÷ 3 = **+1.7 pp**.
- Mean requested (all six) = (15.9 + 14.7 + 19.9 + 40.9 + 33.8 + 8.0) ÷ 6
  = 133.2 ÷ 6 = **22.2%**.
- Mean approved (all six) = (18.3 + 16.0 + 21.3 + 35.1 + 33.4 + 8.0) ÷ 6
  = 132.1 ÷ 6 = **22.02%** (22.0166…%).
- Mean delta (all six) = 22.02 − 22.2 = **−0.18 pp** — the headline
  "reduction" is entirely attributable to the two large negative cases
  (−5.8 and −0.4 pp) offsetting three upward revisions.

*Verification.* Each Δ recomputed individually; aggregate identity
mean(approved) − mean(requested) = mean(Δ) holds: −1.1 ÷ 6 = −0.183… ≈ −0.18 pp
(sum of Δ column = 2.4 + 1.3 + 1.4 − 5.8 − 0.4 + 0.0 = −1.1).

### A4. Extreme-Shock Threshold

*Formula.* Flag if approved% ≥ 25.0%.

*Substitution.* Ambetter 35.1% ≥ 25% ✓; Keystone Health Plan Central
33.4% ≥ 25% ✓; all other documented approvals (18.3, 16.0, 21.3, 8.0)
< 25% ✗. Count = 2 of 6 = **33.3%** of documented cases.

### A5. Finding-Count Reconciliation (7 Findings)

*Detectors.* (a) Δ > 0; (b) approved ≥ 25%; (c) crosswalk flag;
(d) area issuers ≥ 3 and county issuers ≤ 1; (e) subsidiary spread > 15%.

*Substitution per case.* Health Partners: (a) only → 1. Keystone East:
(a) → 1. QCC: (a) → 1. Ambetter: (b) → 1 (county count 3 defeats (d)).
Keystone Central: (b) → 1 (county count 2 defeats (d)). UnitedHealthcare:
(c) + (d) (area 4 ≥ 3, county 1 ≤ 1) → 2. Spread detector (e): no case
carries the field → 0.

*Total.* 1 + 1 + 1 + 1 + 1 + 2 + 0 = **7 findings**, matching the
dashboard's live detector output on the same records.

### A6. Worked KPI Derivation (Verification-Harness Payload)

*Scope.* Lehigh County (42077, RA6), two records: benchmarks $455.25 and
$480.75; enrollments 2,400 and 1,600.

*Formulas and substitution.*

- Active issuers = |{33871, 22444}| = **2**
- Average Silver benchmark = (455.25 + 480.75) ÷ 2 = 936.00 ÷ 2 = **$468.00**
- Total enrollment = 2,400 + 1,600 = **4,000**
- Enrollment-bar width = 4,000 ÷ max(4,000) × 100 = **100%**

*Verification.* These are the exact values asserted by the Node
verification suite (`verify_live_seed_dashboard.mjs`) against the bound
`applyLiveRatingSeed` implementation.

### A7. Subsidy-Cliff Framing Arithmetic

*Reported inputs.* Average gross individual increase = 15.97%; average
net premium increase after enhanced-credit expiry ≈ 102% (reported,
[WVIA News, 2026](https://www.wvia.org/news/local/2026-10-15/pennie-rates-rise-across-the-board-for-2027-despite-being-lower-than-insurers-initial-proposals));
cancellations ≈ 214,000 (reported).

*Derivations.*

- Ratio = 102 ÷ 15.97 = **6.39×** (the net spike is ~6.4 times the gross headline).
- Gap = 102 − 15.97 = **86.03 pp**.

*Interpretation.* Quoting only the gross approved delta understates the
consumer-facing change by roughly an order of magnitude relative to the
post-subsidy net figure; the two cancellations-era quantities are
reported values and are not recomputed here.

## Appendix B: Proofreading and Corrections Log

Editorial changes made while preparing this document and its companion
code, recorded for transparency:

1. **Rating-area bindings corrected.** A draft ingest map bound most
   counties to incorrect rating areas (e.g., Philadelphia to RA1, Adams
   to RA8). All 67 bindings were reset to the canonical table in
   Appendix A1 and are now asserted by unit tests (Philadelphia RA8,
   York RA7, Allegheny RA4, Bucks RA8, Lehigh RA6).
2. **Spelling standardized.** "McKean" retained as the canonical county
   spelling; enrollee/enrollment hyphenation unified to APA "enrollment"
   in prose (code identifiers unchanged).
3. **Duplicate headings removed.** Repeated branch-status lines in the
   source transcript (e.g., `feat/fdroid-metadata...origin/...` reflections)
   were treated as log artifacts, not headings, and excluded from the
   outline counts.
4. **Numbers normalized.** Percentage-point deltas standardized to one
   decimal with explicit pp units; derived means recomputed rather than
   carried over (Appendix A3).
5. **Terminology.** "Sample" reserved for deterministic seed data;
   "documented" reserved for PID-reported values with citations. No
   sample figure is presented as a filing result.
6. **Shell-flag prose fixed.** A stray backslash escape in the binder's
   numeric-cleaning regex (`[$,%\s]` in generated JavaScript) was
   corrected through the Python string layer and covered by the
   verification suite.
