# Keystone Health — Proposed UX Information Architecture (Material 3)

Status: proposed layout (current screens not fully reviewed). Organize around what the patient is trying to do.

## Primary navigation (4-5 tab model)
| Tab | User question | Contains |
|---|---|---|
| **Home** | “What needs my attention?” | Deadlines, open cases, next step |
| **Check** | “Is this bill right?” | Upload, EOB comparison, findings |
| **Appeal** | “What do I do about it?” | Timeline, letters, evidence, progress |
| **Learn** | “What are my rights?” | Plain-language guides, glossary, sources |
| **Community** | “Is this happening to others?” | Opt-in anonymized trends + how data is collected |

Settings (top bar / settings screen): privacy, language, accessibility, export, app version. Use Material 3 NavigationBar on phones.

## Section explanation card (top of every section)
- **What this does** (one sentence).
- **What you’ll need** (bill/EOB/etc.).
- **What you’ll get** (findings/checklist/letter).
- **Where your data goes** (“Stays on this phone” / “Will be shared”) — only when true.

## Usability rules
1. One primary action per screen; visible step counter (“Step 2 of 4”); save drafts automatically.
2. Results in words + icon (not color alone): “Looks OK”, “Question this”, “Can’t tell yet”.
3. Every finding has “Why am I seeing this?” (inputs, arithmetic, rule/citation, source/date checked, confidence).
4. Tap-to-explain terms (CARC, coinsurance, allowed amount) in place.
5. Empty/error states say what happened and how to fix; offer a sample bill before real data.
6. Accessibility from start: Spanish, TalkBack labels, large text, 48dp targets, status conveyed by text+icon.
7. Data handling labels are explicit per action; sharing/export is opt-in with redaction preview.

## Rollout
Start with one complete **Check → Appeal** path, then usability-test with ~5 people unfamiliar with insurance using a fake bill (ask what each screen does and what they’d tap next; rewrite where they hesitate).
