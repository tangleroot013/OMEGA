# TUI `/artifact` Reference

## Picker Controls
| Key | Command | Behavior |
| --- | --- | --- |
| `↑` / `↓` | `nav.scroll_line` | Move selection across artifacts |
| `h` / `l` (`←` / `→`) | `nav.switch_button` | Switch focus between `open`, `approve`, and `reject` |
| `p` | `confirm.preview` | Toggle 12-line indented preview under selected row |
| `y` | `confirm.approve` | Approve highlighted file (`✓ approved`) |
| `n` | `confirm.reject` | Reject highlighted file (`✗ rejected`) |
| `Shift+A` | `confirm.approve_all` | Bulk-approve all pending actionable files |
| `Shift+R` | `confirm.reject_all` | Bulk-reject all pending actionable files |
| `Enter` | `nav.confirm` | Open detail viewer or trigger focused button |
| `Esc` | `nav.escape` | Save review state, submit to agent thread, and return to prompt |

## Media Drawer & Detail Viewer Controls
- **Media Drawer:** Press `Enter` on `Media` to expand/collapse (`PNG`, `JPG`, `WebP`, `SVG`, `MP4`, `WebM`); press `Enter` on an asset to open in the OS viewer.
- **Navigation:** `j`/`k` or `↑`/`↓` line scroll, `PgUp`/`PgDn` page scroll, `g` top, `Shift+G` bottom, `l` toggle line numbers.
- **Comments:** `c` opens inline editor on active line (`Esc` saves `💬`), `d` deletes comment on active line.
- **Mermaid Diagrams:** `m` cycles `ASCII box art` (default) -> `Kitty graphics image` (`ctrl+=` zoom in, `ctrl+-` zoom out) -> `Raw code`.
