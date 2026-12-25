# Troubleshooting — stale MCP device credential

Detail file for skill 'mcp-reset'. Read when diagnose/verify disagree with reality, or when restoring a backup.

## How the diagnosis works

- Current credential: the TOKEN= line in '~/.config/antigem/device-access'. The running extension host's AGY_DEVICE_ID env fingerprint matches this TOKEN — that is the value the localhost servers on ports 8767/8867 expect.
- Configured credential: X-Device-Id header per server in '~/.antigem_bridge/opencode/opencode.json' (nested mcp.servers) and '~/.antigem_bridge/opencode/mcp_servers.json' (flat). Both files are app-managed; the plugin backs them up before rewriting.
- Comparison is by SHA-256 fingerprint (first 8 hex chars). Equal fingerprint = match. In the proven incident the configured value was a stale 16-char ID (fingerprint bf3086e6...) matching no candidate derived from the TOKEN (full token, first/last 16, sha/md5/sha1 derivations all differed).

## Symptom map

- diagnose = stale-credential, apply succeeds, verify = verified, real call works: Done — the normal fixed path. Note the backup folder name in your report.
- diagnose = healthy but a real MCP call still 401s: Config is right; the live session/bridge registration is stale. Restart the OpenCode service once (opencode service restart, expect session interruption), retest. If still failing, user must reconnect via /mcps in the app.
- apply reports verification still stale: A write did not take (watcher/app rewrote the file, or permissions). Check the backup folder exists, then re-run diagnose. Do not loop applies — escalate to /mcps reconnect and re-diagnose in a new chat.
- diagnose errors on missing TOKEN/config: Files unreadable or app layout changed. Report the exact error; this is now an app-side repair (reconnect servers in /mcps so the app regenerates configs), not something to hand-edit blindly.
- Remote (non-localhost) server failing instead: Different problem (OAuth token, ~/.mcp-auth). Do NOT use this apply for it — it only touches http://127.0.0.1 servers. Use the server own sign-in (/mcps) flow.

## Restoring a backup

1. 'mcp_backup_list' shows folders like '~/backups/mcp-reset-2026-12-15T22-01-10-000Z/' containing 'opencode.json' and 'mcp_servers.json'.
2. Copy both files back over '~/.antigem_bridge/opencode/' (terminal cp, or file tools).
3. Re-run 'mcp_reset_verify' and one real MCP call to confirm state.

## Agent-side checks that complement this plugin

- 'opencode mcp list' from the terminal — shows connected / needs authentication per server.
- Log lines: grep for 'mcp connected' or 'reconnect failed' in ~/.local/share/opencode/log/opencode.log — timestamps show whether reconnects happened after the rewrite.
- 'opencode service status' plus 'opencode api get /api/info' — service liveness/PID.
- A service restart changes the PID but does not by itself refresh the device credential; only the header rewrite (this plugin) or an app-side /mcps reconnect does.
