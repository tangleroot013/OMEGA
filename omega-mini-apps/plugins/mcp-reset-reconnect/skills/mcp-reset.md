---
name: Reset failing personal MCPs
description: Fix every-personal-MCP-returns-Unauthorized (401) by diagnosing stale X-Device-Id headers in the AntiGem bridge configs, backing them up, rewriting them to the current device TOKEN, and verifying — the exact reset proven on-device 2026-12-15.
---

# Reset failing personal MCPs (401 on every personal server)

## When to use this

All the local MCP servers fail at once with 'MCP server ... needs authentication: Unauthorized. Sign in from /mcps.' (notes, theme, language, browser, terminal, pet, both developer MCPs, extension plugins), while built-ins (automation, opencode tools) and remote servers (stitch) still work. Server logs show 'mcp http authentication rejected status=401' / 'mcp reconnect failed' for the local servers. That pattern means the X-Device-Id header in the bridge configs is stale relative to the device TOKEN the app servers currently expect — a restart alone does not fix it (proven: service restarted, same 401s).

Detail file: 'troubleshooting.md' (read with get_skill_file, skill 'mcp-reset') for fingerprints, restore steps, and when to escalate to a manual /mcps reconnect.

## Tools (server: this plugin)

Call them in this order. They never return secret values — only SHA-256 fingerprints (first 8 hex chars) and lengths. Paths are hardcoded in the worker; there is no caller-supplied path argument to misuse.

1. 'mcp_diagnose' — read-only. Compares every localhost server header in '~/.antigem_bridge/opencode/opencode.json' and 'mcp_servers.json' against the TOKEN in '~/.config/antigem/device-access'. Expect diagnosis 'stale-credential' listing the stale servers, or 'healthy' if headers already match.
2. 'mcp_reset_apply' with dry_run true — preview: how many headers would change in each file, and the planned backup folder. No writes.
3. 'mcp_reset_apply' with empty arguments — backs up both configs to '~/backups/mcp-reset-<timestamp>/' first, rewrites only stale localhost (http://127.0.0.1) headers, then re-reads and verifies. Remote servers are never touched. If already healthy it is a verified no-op (no backup, no writes).
4. 'mcp_reset_verify' — confirm verdict 'verified' with zero stale servers.
5. Test one real MCP call from your own toolset (e.g. notes_list with limit 1, language_list, or miniapp_list). The config watcher normally reconnects servers live within seconds of the rewrite — no restart required.
6. Only if step 5 still fails: 'opencode service restart' from the terminal tool (expect one interruption/resume of this session), then test again.

## Guardrails

- Never print, copy into chat, or log the TOKEN or header values — fingerprints only.
- Never edit the configs by hand outside this apply flow, and never skip the backup.
- Do not clear '~/.mcp-auth/' tokens for this symptom: those are remote OAuth tokens (e.g. stitch, which still works); the 401s here are the local device credential.
- If 'mcp_reset_verify' still reports stale after an apply, or the app keeps regenerating the stale short ID after a /mcps reconnect, stop and escalate: ask the user to reconnect the servers in /mcps in the AntiGem app, then re-run 'mcp_diagnose' in a fresh chat. Interactive sign-in is a user-only step.
- To undo a reset: restore the two JSON files from the 'mcp_backup_list' folder (see 'troubleshooting.md'), then re-test one MCP call.
