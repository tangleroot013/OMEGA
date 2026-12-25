# Keystone Health Wiki

Keystone Health is a Pennsylvania public-health audit and appeals support project. It combines:

- **Real-world public data** (PA PID rate filings, Pennie/ACA rating areas, Medicaid/CHIP/Medicare appeal authorities) folded into the app as verified assets.
- **A stdlib-only Python audit/appeal engine** (Chaquopy-compatible) for deterministic claim/SOL and 2027 PA appeal-clock calculations.
- **An Android/Compose app shell** (Kotlin + Chaquopy) that surfaces audit results and evidence.
- **A primary-source data pond** (APA 7th references, plain-language guides, and PDF exports).

## Start here

| Page | What it covers |
|---|---|
| [Architecture](Architecture.md) | Repo/app layout, modules, data flow |
| [Real-World Datasets](Real-World-Datasets.md) | Bundled real-world datasets, manifests, provenance |
| [PA 2027 Appeals and Deadlines](PA-2027-Appeals-and-Deadlines.md) | Appeal clocks, routing guards, AIC thresholds |
| [Data Pond and Primary Sources](Data-Pond-and-Primary-Sources.md) | APA 7th source catalog, PDFs, layman guides |
| [Build and Test](Build-and-Test.md) | Local checks, Termux gate, Android build notes |
| [Security and Integrity](Security-and-Integrity.md) | Manifest/sha256 policy, gate, secret scan, hook behavior |
| [UI Roadmap](UI-Roadmap.md) | Planned Material 3 audit UI add-ons and acceptance checks |

## Primary-source policy

All statutory/regulatory numbers in the data pond and real-world parameter datasets carry:
- `data_pond_source_id` (maps to `data-pond/primary_sources.json`)
- source URL
- publisher
- `verified_date`

See [Data Pond and Primary Sources](Data-Pond-and-Primary-Sources.md).
