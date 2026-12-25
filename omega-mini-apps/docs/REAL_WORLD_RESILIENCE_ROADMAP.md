# Keystone Health — Real-World Resilience Roadmap (proposed)

Status: proposed backlog (not implemented). Prioritize trust/safety over new screens.

## P0 — Trustworthy rules (do first)
1. **Versioned rules with citations** — each finding shows statute/regulation, effective date, last-verified date, and source URL; CI fails on stale/overdue review entries.
2. **Synthetic golden test corpus** — deterministic cases for every rule, including boundaries (e.g. $399.99/$400.00/$400.01, notice-vs-receipt clocks, AIC thresholds).
3. **“Why this flag” view** — Material 3 bottom sheet showing inputs, arithmetic, rule/citation, and confidence; wording as “check this”, not “violation”; “unable to assess” is a valid outcome.

## P1 — Patient-safe workflows
4. **Deadline tracker** — compute appeal/dispute/IDR windows from notice dates (notice vs presumed receipt), show assumptions, local reminders only.
5. **Appeal packet builder** — editable letter + evidence checklist + PDF from a finding; mark output as information, not legal advice.
6. **On-device EOB scanning** — FOSS OCR only (no ML Kit for F-Droid), required confirmation screen before ingest.

## P1 — Privacy/security
7. **PHI at the door** — pre-commit/CI scanning for patient data/secrets; synthetic fixtures only; block real uploads.
8. **Encrypted case vault** — Keystore-backed storage, app lock, passphrase-protected export.
9. **Redaction preview** — show exactly what leaves device before any share/export; export only scrubbed artifacts.

## P2 — Access and release integrity
10. **Accessible bilingual UI** — Spanish, TalkBack, large text, plain-language summaries.
11. **Verifiable releases** — reproducible build, signed tags/APKs, checksums, SBOM; R8 enabled for release builds.
12. **Opt-in community data** — sharing opt-in only, on-device redaction, small-group suppression; pseudonymized records can still be re-identified.

## Repo hygiene (parallel)
- Settle canonical Keystone repo (avoid `keystone-health`/`Keystone_Health`/`Keystone-Health` drift); archive/redirect duplicates.
- Reconcile feature branches (`feat/rate-registry`, `feat/fdroid-metadata`) against `main` before new work.
- Require CI checks on `main` (tests, manifest/validate checks).
- Date/verify rate/legal references (replace synthetic CMS fixtures with sourced MPFS release; unverified GPCI areas fail closed).
