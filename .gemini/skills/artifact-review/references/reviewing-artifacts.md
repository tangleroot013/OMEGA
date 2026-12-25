# Reviewing Artifacts in TUI (`/artifact` / `ctrl+r`)

## Two-Layer Workflow
- **Artifact Picker (`ctrl+r` or `/artifact`):** Checklist of actionable code, config, and plan Markdown files (`[ ]`, `✓ approved`, `✗ rejected`) with `↑`/`↓` (`nav.scroll_line`), `h`/`l` or `←`/`→` (`nav.switch_button`), `p` (`confirm.preview` 12-line indented preview), `y`/`n` (`confirm.approve`/`confirm.reject`), `Shift+A`/`Shift+R` (`confirm.approve_all`/`confirm.reject_all`), `Enter` (`nav.confirm`), and `Esc` (`nav.escape`), plus collapsible **Media** drawer (`PNG`, `JPG`, `WebP`, `SVG`, `MP4`, `WebM`).
- **Artifact Detail Viewer:** Full-screen audit view with `j`/`k` or `↑`/`↓` line scroll, `PgUp`/`PgDn` page scroll, `g`/`Shift+G` top/bottom jump, `l` line gutter toggle, inline `💬` line comments (`c` edit, `Esc` save, `d` delete), and Mermaid rendering (`m` cycles `ASCII box art` -> `Kitty graphics image` with `ctrl+=`/`ctrl+-` zoom -> `Raw code`).

## Follow-Up Docs & Controls
- **Conversations (`/docs/cli/conversations`):** Resume sessions and fork branches after `/artifact` decisions are submitted.
- **Settings, Rendering & Keybindings (`/docs/cli/settings`):** Tune hotkeys, preview lines, and Mermaid rendering modes.
- **Permissions & Sandbox (`/docs/cli/sandbox`):** Enforce containment rules before applying edits to the local filesystem.
