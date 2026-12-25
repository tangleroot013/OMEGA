# Real-World Datasets

Real-world datasets are built from public primary sources and folded into the Android app as assets.

## Datasets

| Dataset | File | What it contains | Source |
|---|---|---|---|
| PA PY2027 PID Rate Filings | `pa_py2027_rate_filings.json` | 31 real Individual Market rate filings (insurer, tracking #, requested/approved %, delta, market share, decision/summary URLs) | PA Insurance Dept (PS-033) |
| PA Rating Areas / Counties / HIOS | `pa_rating_areas_counties_hios.json` | 9 rating areas, 67 counties, 656 county-issuer records (FIPS, HIOS issuer IDs, silver benchmark values where present) | PID/CMS SBE PUF 2026 + URRT PUF 2027 (PS-033) |
| PA 2027 Program Parameters | `pa_2027_program_parameters.json` | 24 verified 2027 parameters (Medicaid work/community engagement, retroactivity, MA/CHIP/Pennie appeal clocks, Medicare AIC 2027, FPL) | H.R.1/OBBBA, CMS, DHS, PID, IRS (primary-source IDs in file) |

## Locations (kept identical)

- Source of truth: `data-pond/real-world/`
- App bundle: `app/src/main/assets/real_world/`

Both directories contain the same files and the same `REAL_WORLD.sha256` manifest.

## Verify

```sh
cd data-pond/real-world && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256
cd app/src/main/assets/real_world && LC_ALL=C sha256sum -c --strict REAL_WORLD.sha256
```

## Rebuild

```sh
python3 scripts/build_real_world_data.py
```

The builder copies byte-identical datasets/README/manifest into `app/src/main/assets/real_world/`.

## Real-world claim/ledger records

The repo also includes real PID filing audit records derived from the published PY2027 filings (not synthetic demo rows):

- `raw-claims/claims.jsonl` — 31 real rate-filing audit records
- `data-curated-ledger/ledger.jsonl` — 31 curated records with variance/delta
- `data-curated-ledger/_quarantine/claims.jsonl` — empty (no quarantined filings; all 31 have numeric approved rates)
- `manifests/provenance.jsonl` — compact, sorted-key JSONL provenance
- `public-pond/statutory_counts.json`, `public-pond/variance_summary.json` — aggregates derived from real filings

Rebuild:

```sh
python3 scripts/build_real_world_claim_records.py
python3 scripts/check_provenance_jsonl.py --path manifests/provenance.jsonl
```
