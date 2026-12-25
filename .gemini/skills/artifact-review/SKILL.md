---
name: artifact-review
description: Guide TUI /artifact workflows, keybindings, inline line comments, media drawer interactions, Mermaid diagram rendering modes, pre-commit artifact audits, and bundle verification tests before applying local filesystem edits.
---

# Artifact Review Workflow

Audit generated code, plans, diffs, and media assets via the TUI `/artifact` review interface (`ctrl+r`) before writing local filesystem changes.

## Picker & Drawer Keybindings (`ctrl+r` / `/artifact`)

- **Navigation & Buttons:** `↑`/`↓` (`nav.scroll_line`) move across artifacts; `h`/`l` or `←`/`→` (`nav.switch_button`) focus `open`, `approve`, or `reject`.
- **Preview & Decisions:** `p` (`confirm.preview`) toggles a 12-line indented preview; `y` (`confirm.approve`) marks `✓ approved`; `n` (`confirm.reject`) marks `✗ rejected`; `Shift+A` (`confirm.approve_all`) approves all pending files; `Shift+R` (`confirm.reject_all`) rejects all pending files.
- **Confirm & Submit:** `Enter` (`nav.confirm`) opens the detail viewer or activates the focused button; `Esc` (`nav.escape`) saves review state, submits to the agent thread, and returns to the prompt.
- **Media Drawer:** Focus `Media` (`PNG`, `JPG`, `WebP`, `SVG`, `MP4`, `WebM`) and press `Enter` to expand/collapse; press `Enter` on an asset to open in the OS viewer.

## Detail Viewer & Mermaid Keybindings

- **Scrolling & Gutter:** `j`/`k` or `↑`/`↓` line scroll, `PgUp`/`PgDn` page scroll, `g` top, `Shift+G` bottom, `l` toggle line numbers.
- **Line Comments:** `c` opens the inline editor on the active line (`Esc` saves `💬`); `d` deletes the comment on the active line.
- **Mermaid Modes:** `m` cycles `ASCII box art` (default) -> `Kitty graphics image` (`ctrl+=` zoom in, `ctrl+-` zoom out) -> `Raw code`.

## Pre-Commit Audit & Validation Rules

1. **Explicit Approvals:** Every modified or added artifact has an explicit review decision (`✓ approved`), with zero unreviewed pending items or unresolved `💬` comments.
2. **Secret Hygiene:** Reject or unstage `.env*`, `.git-credentials`, `.npmrc`, `*.key`, `*.pem`, `*.cer`, `*.jks`, or `*.enc`.
3. **Mermaid & Media Checks:** Ensure balanced `mermaid` fences and verify local referenced media files exist and are non-empty.
4. **Verification Gate:** Run `scripts/verify_artifact_bundle.sh <dir>` and `tests/test_verify_artifact_bundle.sh` before committing.

## Files

- `references/tui-reference.md`: Full `/artifact` picker, media drawer, detail viewer, and Mermaid reference.
- `references/pre-commit-checklist.md`: Pre-commit artifact review checklist.
- `references/sample-implementation-plan.md`: Sample implementation plan with a Mermaid architecture diagram.
- `scripts/verify_artifact_bundle.sh`: Validates artifact directories for secrets, Mermaid fences, and media files.
- `tests/test_verify_artifact_bundle.sh`: Verifies `verify_artifact_bundle.sh` against valid and invalid bundles.
