# Data Pond and Primary Sources

The data pond is the project's primary-source evidence layer. It is designed to be auditable (source IDs/URLs/dates) and readable (plain-language guides + printable PDFs).

## What's inside

| Path | Purpose |
|---|---|
| `data-pond/primary_sources.json` | Machine-readable snap of all primary sources (APA 7th, URL, publisher, date, retrieval, notes) |
| `data-pond/APA_REFERENCE_LIST.md` | APA 7th reference list (all sources) |
| `data-pond/LAYMANS_GUIDE.md` | Plain-language guide to the source set |
| `data-pond/category_pages/*.md` | Plain-language guides by category |
| `data-pond/pdf/*.pdf` | Print-ready PDF exports (all-sources + category exports) |
| `data-pond/snaps/*.json` | Per-source JSON snap records |

## APA 7th

Every source entry in `primary_sources.json` includes an `apa` field and metadata. Example fields:

- `id` (stable source ID, e.g. `PS-033`)
- `title`, `publisher`, `date`
- `url`, `retrieved`
- `apa` (formatted reference)
- `category`, `doc_type`, `notes`

## PDF exports

Regenerate:

```sh
python3 scripts/export_data_pond_pdfs.py
```

Exports are stdlib-only (no external PDF dependency) and written to `data-pond/pdf/`.

## Coverage

The catalog covers PA/US primary authorities used by Keystone Health: H.R.1/OBBBA, Medicaid/CHIP regulations (42 CFR), Medicare appeals/AIC (42 CFR/CMS), Pennie/ACA (45 CFR), PA Code/PA statutes (55 Pa. Code, 40 P.S.), PID rate filings, PHIEA, and related primary program sources. See `data-pond/primary_sources.json` for the full list.
