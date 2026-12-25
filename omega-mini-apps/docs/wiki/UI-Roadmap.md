# UI Roadmap (Material 3)

Planned/iterative UI add-ons for the PA health insurance audit app (Kotlin + Jetpack Compose Material 3). These are roadmap items; the current shipped scaffold includes `MainActivity` + `AuditScreen`/`AuditViewModel` wired to the Chaquopy bridge and real-world assets.

1. **Adaptive Triage Workspace** — `ListDetailPaneScaffold` for county/carrier filing lists + statutory evidence/appeal clocks (single pane on phones).
2. **Expressive Filing Delta Chips & Wavy Indicators** — `FilterChip`/segmented market filters (Individual/Small Group/Pennie), wavy progress for appeal windows, slider for out-of-pocket modeling.
3. **CARC / Denial Code Bottom Sheets** — `ModalBottomSheet` with plain-English reason codes, statutory citations, printable dispute checklist.
4. **Requested vs. Approved Rate Comparison Cards** — PID filing deltas with accessible color+text/icon (never hue-only).
5. **County Rating-Area Selector (RA1–RA9)** — combobox/search mapping PA counties/FIPS to issuer filings and silver-benchmark context with explicit provenance/`null` badges.
6. **Appeal Clock Timeline Rail** — vertical stepper for internal appeal/external review/statutory deadlines with clock-basis labels.
7. **Redaction Preview Toggle** — segmented control for raw-draft vs HMAC-redacted export preview before share/print.
8. **Citation & Provenance Drawer** — source cards linking each rule/rate row to PID/CMS/statutory authority URL + retrieval date.
9. **Offline Bundle Integrity Pill** — compact status for `REAL_WORLD.sha256` / `MANIFEST.sha256` verification (verified/drifted/fallback).
10. **TalkBack & Large-Font Audit Mode** — 125%–200% font-scale and traversal-order checks across tables/chips/forms.

## Acceptance checks (per add-on)
- Accessibility: contrast/text labels not hue-only; TalkBack labels; large-font layout passes.
- Provenance: every displayed rule/rate shows source ID/URL/retrieval date.
- Integrity: real-world asset reads are manifest-verified; drift fails closed.
