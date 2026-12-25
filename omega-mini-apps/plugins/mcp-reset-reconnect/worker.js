// MCP Reset & Reconnect — fixes the 'every personal MCP returns 401' failure.
//
// Root cause this plugin codifies (proven on-device 2026-12-15): the two
// app-managed bridge configs carry an X-Device-Id header that no longer
// matches the device TOKEN in ~/.config/antigem/device-access, so every
// localhost MCP server (ports 8767/8867) rejects the OpenCode service with 401
// while remote servers (stitch) and built-ins keep working. The fix is to
// back up both configs, rewrite stale localhost headers to the current
// TOKEN, and verify by fingerprint. Secret values are never returned —
// only SHA-256 fingerprints (first 8 hex chars) and lengths.

const DEVICE_ACCESS = '~/.config/antigem/device-access';
const CONFIG_FILES = [
  { path: '~/.antigem_bridge/opencode/opencode.json', nested: true, label: 'opencode.json' },
  { path: '~/.antigem_bridge/opencode/mcp_servers.json', nested: false, label: 'mcp_servers.json' },
];

function text(value) {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}
function fail(error) {
  return { isError: true, content: [{ type: 'text', text: JSON.stringify({ success: false, error }, null, 2) }] };
}
async function sha8(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(value)));
  return [...new Uint8Array(digest)].map(function (b) { return b.toString(16).padStart(2, '0'); }).join('').slice(0, 8);
}
function validateArgs(args, allowed) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('arguments must be an object');
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error('unexpected argument: ' + k);
}
async function readToken() {
  const raw = await chrome.antigem.readFile({ path: DEVICE_ACCESS, encoding: 'utf8' });
  for (const line of String(raw).split(/\r?\n/)) {
    if (line.startsWith('TOKEN=')) {
      const token = line.slice(6).trim();
      if (!token || /\s/.test(token) || token.length < 8) throw new Error('TOKEN in device-access is missing or malformed');
      return token;
    }
  }
  throw new Error('no TOKEN= line in device-access');
}
function serversOf(cfg, nested, label) {
  const servers = nested ? (cfg && cfg.mcp && cfg.mcp.servers) : cfg;
  if (!servers || typeof servers !== 'object' || Array.isArray(servers)) {
    throw new Error(label + ' does not contain an MCP servers object');
  }
  return servers;
}
async function inspect(token) {
  const targetFp = await sha8(token);
  const files = [];
  for (const f of CONFIG_FILES) {
    const raw = await chrome.antigem.readFile({ path: f.path, encoding: 'utf8' });
    let cfg;
    try { cfg = JSON.parse(raw); } catch (e) { throw new Error(f.label + ' is not valid JSON: ' + e.message); }
    const servers = serversOf(cfg, f.nested, f.label);
    const entries = [];
    let remoteSkipped = 0;
    for (const pair of Object.entries(servers)) {
      const name = pair[0], s = pair[1];
      if (!s || typeof s !== 'object') continue;
      const url = String(s.url || '');
      if (!url.startsWith('http://127.0.0.1')) { remoteSkipped++; continue; }
      const header = s.headers && typeof s.headers === 'object' ? s.headers['X-Device-Id'] : undefined;
      const has = typeof header === 'string' && header.length > 0;
      entries.push({ name: name, url: url, headerPresent: has, fingerprint: has ? await sha8(header) : null, match: header === token });
    }
    files.push({
      label: f.label, path: f.path, cfg: cfg, nested: f.nested, entries: entries, remoteSkipped: remoteSkipped,
      matched: entries.filter(function (e) { return e.match; }).length,
      stale: entries.filter(function (e) { return !e.match; }).map(function (e) { return e.name; }),
    });
  }
  return { token: token, targetFp: targetFp, files: files };
}
async function diagnose(args) {
  validateArgs(args, []);
  const token = await readToken();
  const state = await inspect(token);
  const staleTotal = state.files.reduce(function (n, f) { return n + f.stale.length; }, 0);
  return text({
    success: true,
    diagnosis: staleTotal === 0 ? 'healthy' : 'stale-credential',
    target: { tokenLength: token.length, tokenFingerprint: state.targetFp },
    files: state.files.map(function (f) {
      return {
        label: f.label, path: f.path,
        localhostServers: f.entries.length, matched: f.matched, stale: f.stale, remoteSkipped: f.remoteSkipped,
        servers: f.entries.map(function (e) { return { name: e.name, url: e.url, headerPresent: e.headerPresent, fingerprint: e.fingerprint, match: e.match }; }),
      };
    }),
    recommendation: staleTotal === 0
      ? 'All localhost headers match the current device TOKEN. If MCP calls still fail, test one real call (e.g. notes_list) — the app may need /mcps reconnect to re-register servers.'
      : 'Stale X-Device-Id on the listed servers explains 401s on every personal MCP. Run mcp_reset_apply with dry_run=true to preview, then apply.',
  });
}
async function verify(args) {
  validateArgs(args, []);
  const token = await readToken();
  const state = await inspect(token);
  const stale = [];
  for (const f of state.files) for (const n of f.stale) stale.push(f.label + ':' + n);
  return text({
    success: stale.length === 0,
    verdict: stale.length === 0 ? 'verified' : 'still-stale',
    targetFingerprint: state.targetFp,
    files: state.files.map(function (f) { return { label: f.label, localhostServers: f.entries.length, matched: f.matched }; }),
    staleServers: stale,
    note: stale.length === 0
      ? 'Every localhost X-Device-Id matches the current device TOKEN. Test a real MCP call next.'
      : 'Run mcp_reset_apply (backup is automatic) or restore a backup from mcp_backup_list.',
  });
}
async function apply(args) {
  validateArgs(args, ['dry_run']);
  if (args.dry_run !== undefined && typeof args.dry_run !== 'boolean') throw new Error('dry_run must be a boolean');
  const token = await readToken();
  const state = await inspect(token);
  const plan = state.files.map(function (f) { return { file: f.label, path: f.path, wouldChange: f.stale.length, servers: f.stale }; });
  const totalChanges = plan.reduce(function (n, p) { return n + p.wouldChange; }, 0);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = '~/backups/mcp-reset-' + stamp;
  if (args.dry_run) {
    return text({ success: true, dry_run: true, wouldChangeTotal: totalChanges, plan: plan, backupDirPlanned: totalChanges ? backupDir : null, note: totalChanges ? 'No writes made. Re-run without dry_run to back up and rewrite.' : 'Already healthy — nothing would change.' });
  }
  if (totalChanges === 0) {
    return text({ success: true, applied: false, reason: 'already-healthy', wouldChangeTotal: 0, plan: plan, note: 'All localhost headers already match the current TOKEN; no backup or writes needed.' });
  }
  for (const f of CONFIG_FILES) {
    await chrome.antigem.copyFile({ from: f.path, to: backupDir + '/' + f.label });
  }
  const changedPerFile = [];
  for (const f of state.files) {
    const servers = serversOf(f.cfg, f.nested, f.label);
    let changed = 0;
    for (const s of Object.values(servers)) {
      if (s && typeof s === 'object' && String(s.url || '').startsWith('http://127.0.0.1')) {
        if (!s.headers || typeof s.headers !== 'object') s.headers = {};
        if (s.headers['X-Device-Id'] !== token) { s.headers['X-Device-Id'] = token; changed++; }
      }
    }
    const tmpPath = f.path + '.tmp-mcpreset';
    await chrome.antigem.writeFile({ path: tmpPath, data: JSON.stringify(f.cfg, null, 2) + '\n', encoding: 'utf8' });
    await chrome.antigem.copyFile({ from: tmpPath, to: f.path });
    changedPerFile.push({ file: f.label, changed: changed });
  }
  const after = await inspect(token);
  const stillStale = [];
  for (const f of after.files) for (const n of f.stale) stillStale.push(f.label + ':' + n);
  if (stillStale.length) {
    throw new Error('writes done but verification still stale on: ' + stillStale.join(', ') + '. Backups at ' + backupDir + ' — restore from there.');
  }
  return text({
    success: true, applied: true, dry_run: false,
    backupDir: backupDir, changedPerFile: changedPerFile, changedTotal: totalChanges,
    verified: true, targetFingerprint: state.targetFp,
    note: 'Both configs backed up, stale X-Device-Id headers rewritten to the current device TOKEN, and fingerprints re-verified. The OpenCode config watcher reconnects MCP servers live (seconds). Then test one real MCP call (e.g. notes_list). Remote servers were not touched.',
  });
}
async function listBackups(args) {
  validateArgs(args, []);
  let entries = [];
  try {
    entries = await chrome.antigem.listFiles({ path: '~/backups', limit: 500 });
  } catch (e) {
    return text({ success: true, backups: [], note: 'No ~/backups listing available yet (' + e.message + '). Backups are created by mcp_reset_apply.' });
  }
  const backups = (entries || [])
    .filter(function (e) { return e && e.isDirectory && String(e.name || '').startsWith('mcp-reset-'); })
    .map(function (e) { return { name: e.name, path: e.path }; });
  return text({ success: true, backups: backups, note: 'Each folder holds pre-reset copies of opencode.json and mcp_servers.json. Restore by copying them back over the ~/.antigem_bridge/opencode/ files.' });
}
async function execute(tool, args) {
  try {
    switch (tool) {
      case 'mcp_diagnose': return await diagnose(args);
      case 'mcp_reset_apply': return await apply(args);
      case 'mcp_reset_verify': return await verify(args);
      case 'mcp_backup_list': return await listBackups(args);
      default: return fail('Unknown tool: ' + tool + '. Valid tools: mcp_diagnose, mcp_reset_apply, mcp_reset_verify, mcp_backup_list.');
    }
  } catch (e) {
    return fail(String(e && e.message ? e.message : e));
  }
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (!message || message.type !== 'mcp_tool_call') return;
  execute(message.tool, message.args || {}).then(sendResponse, function (e) {
    sendResponse(fail(String(e && e.message ? e.message : e)));
  });
  return true;
});
