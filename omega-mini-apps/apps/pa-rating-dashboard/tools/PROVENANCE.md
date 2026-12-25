# Primary-source provenance — Pennsylvania rating data obtained 2026-12-16

Obtained via browser discovery (CMS/PID pages) + curl with browser UA.
All files under `0700` dir `~/pa-rating-ingest/raw/`, mode 0600.

| Artifact | URL | Size | SHA-256 |
|---|---|---|---|
| PY2026 PA SBE PUF zip | https://www.cms.gov/files/zip/pennsylvaniasbepuf2026.zip | 933,859 B | 427a126ed79003bf28eac6630c51aab187d78fec8b3b6d9e87ce3b001491e3ac |
| PY2027 URRT PUF zip | https://www.cms.gov/files/zip/urr-puf-2027.zip | 8,707,961 B | 4ede85770aad3f85ceb3c1b038a37dc994f4c80e1ec8a27f2425ca304c79ba94 |
| PID ACA filings page (PY2027) | https://www.pa.gov/agencies/insurance/posted-filings-reports-company-orders/posted-product-and-rate-filings/aca-health-rate-filings | 322,064 B | 9e56b2d272713efb1f02a811b1fdc556abf57c5a13453866f6d5b45dc3b27026 |
| PID Ambetter summary PDF | …/plan-year-2027/individual-market/ah-rate-change-summary-indv-mkt.pdf | 3,397,596 B | (in raw/pid/) |
| PID Ambetter decision PDF | …/plan-year-2027/individual-market/ah-rate-change-decision-indv-mkt.pdf | 3,293,980 B | (in raw/pid/) |

## Not available (verified)

- `pennsylvaniasbepuf2027.zip` → **HTTP 404** (2026-12-16 probe). CMS SBE
  archive currently tops out at PY2026; email SBE_PublicUseFiles@cms.hhs.gov
  per CMS page for the PY2027 posting date.
- PA DHS (Dept. of Human Services): **no bulk open download of Medicaid
  managed-care provider rates** — MCO rates are negotiated. Public pieces:
  HealthChoices databooks/enrollment reports via the DHS Managed Care
  Enrollment Information portal; PROMISe fee schedule requires a Provider
  ID login. Not comparable to QHP plan rates; not ingested.

## Contents verified

- SBE 2026 zip: Benefits (20.2 MB), Rates (8.47 MB), Plans (1.74 MB),
  ServiceAreas (185 KB), Networks, BusinessRules. `testzip()` clean.
- URRT 2027 zip: Data Dictionary PDF + WKSH1 (640 KB, 772 rows, 36 PA),
  WKSH2 (54.3 MB plan-level), WKSH3 (1.30 MB, 149 PA area-factor rows).
- PID page: 62 distinct PY2027 PDF links (request + decision per issuer);
  HTML table parses to requested→approved pairs (Ambetter 40.90%→35.13% …).

## Derived artifacts

- Ingest (ServiceAreas + Plans): 656 (county_fips × HIOS issuer) records,
  output sha256 595c646789488325e787c73c571a0011a8be6adb155e56889b66ae8a804b62cb
  (pre-enrichment). Enriched with joined Silver benchmarks (age-21,
  composite tobacco rate, Silver plans from PAPlans metal level):
  328/656 records filled; RA means $465.28–$753.56 (RA6 $643.42).
  Shipped as `apps/pa-rating-dashboard/data/live_rating_seed.json`
  (plan_year 2026; enrollment remains SAMPLE — SBE files carry none).
- WKSH1 note: derived % changes from index-rate columns do NOT reconcile
  with PID requested % (different bases); WKSH1 used as issuer inventory
  corroboration only (e.g. Ambetter 15983, Keystone East 33871,
  Geisinger 22444, Ambetter Solutions 35563 exp=0 new-plan).
