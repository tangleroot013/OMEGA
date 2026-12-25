# Keystone Health — Patient Feature Backlog (proposed)

Status: backlog ideas (not implemented). Informational only; legal/medical outputs require review.

## Priority (start here)
- **2 → 1:** Plan-type identifier first (ACA/Marketplace, employer self-funded/ERISA, Medicaid/CHIP, Medicare), then deadline engine. Wrong plan type => wrong deadlines/regulator. Show "can't tell yet" when unknown.
- **1. Deadline engine:** denial/notice date -> appeal windows with source rule/citation and assumptions (notice vs receipt). Calendar reminders local-only. Ask user to confirm against letter.
- **4/5. Case timeline + call companion:** calls/letters/reference numbers/names in one place; prompt for reference number; exportable.
- **6/9. Help finder:** "What kind of plan do you have?" routes to PA Insurance Dept, Pennie, DHS, CMS/Medicare, or federal as appropriate; show source/contact.
- **3/7 (after trust):** Bill-vs-EOB matcher and evidence packet/PDF (preview before share) once rules/data are verified.

## Patient actions (backlog)
- On-device bill/EOB scan (FOSS OCR), user confirms every field before use.
- Bill-to-EOB matching: duplicates/mismatched amounts/missing EOB lines as questions, not accusations.
- Itemized-bill request letter draft.
- Financial assistance/charity-care screener ("you may qualify"), Medicaid/CHIP/Pennie links.
- Collections letter helper (validation window, dispute draft).
- Records request builder (itemized bill/claim file/medical records) + reply tracker.
- Prior authorization tracker (requested/when/reference/expiry).
- Coverage-change guide (job loss/move/Medicaid renewal deadlines).
- Plan comparison for enrollment (estimates; link to Pennie for official figures).
- Advocate handoff: share chosen, redacted case summary (encrypted file).
- Read-aloud/plain mode, Spanish, TalkBack/large controls.

## Data-powered (build on real PA data)
- My county snapshot (insurers, rate changes, exits) from sourced datasets.
- Insurer report card (denials/appeals/overturns) from PID Transparency in Coverage report (counts/year; do not present overturn rate as personal odds).
- "Appeals are worth checking" prompt (statistics + user's deadline/next step).
- Renewal shock explainer (plan price change vs subsidy change; show 2027 average with household caveat).
- Plan exit alerts; choice map (no causal claims).
- Year-over-year explorer (requested vs approved kept separate).
- Tap any number for source (file/page/data year/retrieval date/hash).
- Release gate: block unsourced/stale/synthetic values.
- Open data downloads (CSV/data dictionary/corrections log).

## Trust/safety requirements (before public beta)
- Legal review of rules and letter templates.
- Correction process: report wrong finding; withdraw bad rule; public corrections log.
- Signed, versioned rule/rate packs (withdraw without app release).
- Privacy threat review before any community uploads; on-device default; opt-in/redacted sharing only.
- Encrypted case vault/backup (device biometrics/passphrase), delete-everything.
- Test with patients including Spanish speaker and TalkBack user.
