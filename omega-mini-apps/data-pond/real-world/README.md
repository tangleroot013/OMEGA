# Real-World Data Pond (Keystone Health)

Verified 2026-12-25. Official primary-source datasets folded into the Android app assets (`app/src/main/assets/real_world/`) with byte-identical copies.

| File | Records / Parameters | Real-World Origin |
|---|---:|---|
| `pa_py2027_rate_filings.json` | 31 carrier rate filings | PA Insurance Department PY2027 ACA individual-market posted filings |
| `pa_rating_areas_counties_hios.json` | 9 rating areas, 67 counties | PA PID / CMS SBE 2026 + URRT 2027 identifier index |
| `pa_2027_program_parameters.json` | 24 sourced parameters | PA DHS, CMS, IRS, Pennie/PHIEA, PA Code, eCFR |

Manifest: `REAL_WORLD.sha256` (LC_ALL=C sorted, sha256sum-compatible). Every parameter carries `data_pond_source_id`, `url`, `publisher`, and `verified_date`.
