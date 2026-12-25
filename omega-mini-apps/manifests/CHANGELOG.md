# Data Pond Changelog

- Initial 5-zone scaffold created with `0700`/`0600` POSIX defaults.
- Added `_quarantine/` zone for SOL-expired and legally contested records.
- Added `public-pond/statutory_counts.json` with statute-domain frequency counts.
- Added `public-pond/variance_summary.json` with variance tier distribution and benchmarks.
- Expanded `manifests/provenance.jsonl` from 1 to 4 entries with per-record lineage.
- Integrated into bilbywilby-mini-apps monorepo (monorepo consolidation v1.0).
- Pre-commit and pre-push hooks enforced for manifest integrity and secret scanning.
- PY2027 ACA rate-filing cycle data mapping completed; all 5 statute domains represented.
