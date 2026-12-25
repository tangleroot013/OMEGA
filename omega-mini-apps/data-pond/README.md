# Keystone Health Primary Source Data Pond

**61 approved primary sources** · APA 7th edition · Verified 2026-12-25

Every entry is an official government, statutory, regulatory, or standards-body source
with an APA 7th-edition reference, a clickable URL, and a plain-language explanation of
what the source can tell you and what you can do with it.

## Quick Reference

| File | Purpose |
|---|---|
| `primary_sources.json` | Canonical machine-readable catalog (use source IDs `PS-001`..`PS-054`) |
| `APA_REFERENCE_LIST.md` | Alphabetized APA 7th-edition reference list |
| `LAYMANS_GUIDE.md` | Plain-language guide: what each source can tell or do |
| `CATEGORY_PAGES/*.md` | Per-category printable reference sheets |
| `pdf/*.pdf` | Print-ready PDF exports (run `scripts/export_data_pond_pdfs.sh`) |

## Categories

| Category | Sources | Focus |
|---|---:|---|
| `01-pa-medicaid-ma` | 17 | Pennsylvania Medicaid / Medical Assistance (PA DHS) |
| `02-pa-chip` | 4 | Pennsylvania CHIP & Children's Coverage |
| `03-pennie-marketplace` | 9 | Pennie Marketplace, Subsidies & Tax Reconciliation |
| `04-federal-statutes-regulations` | 16 | Federal Statutes, Regulations & CMS Guidance |
| `05-pa-insurance-statutes` | 3 | Pennsylvania Insurance Statutes & Disclosures |
| `06-medicare-and-standards` | 12 | Medicare, Cryptographic & Linux Forensics Standards |

## Export & Print All as PDFs

From the repository root:

```sh
bash scripts/export_data_pond_pdfs.sh
```

This writes print-ready Letter-size PDFs into `data-pond/pdf/`:
`Primary_Source_Data_Pond_Complete.pdf`, `APA_Reference_List.pdf`,
`LAYMANS_GUIDE.pdf`, `INDEX.pdf`, and one `Category_*.pdf` per category.
All generated files are 0600; PDFs contain clickable links and page numbers.

## Sourcing Policy

Approved sources are limited to primary authorities (`.gov`, official statutes and
regulations, and official standards bodies). No unverified internal or draft URLs.
Mutable annual thresholds are kept separate from stable statutory citations.
