// AutoJs Script Box — write/save/run small JS scripts against AntiGem APIs.
// Scripts run in this page (the app's own context): they can use the api
// object below plus page globals, so only run code you trust. External
// network is unavailable (no network permission is declared).

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
  keys: function () { return Object.keys(memStore); },
};

export const SCRIPT_TIMEOUT_MS = 5000;
export const MAX_SCRIPT_CHARS = 20000;
const HAPTIC_KINDS = ['light', 'medium', 'heavy', 'selection', 'success', 'warning', 'error'];
export const MCP_ALLOWED = ['notes_mcp', 'theme_mcp'];
export function slugifyFilename(title) {
  const base = String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return (base || 'script') + '.js';
}

export function fmtValue(v) {
  if (typeof v === 'string') return v;
  if (v === undefined) return 'undefined';
  try {
    const s = JSON.stringify(v);
    return s === undefined ? String(v) : s;
  } catch (e) { return String(v); }
}
export function utf8ToB64(text) {
  const bytes = new TextEncoder().encode(String(text));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function b64ToUtf8(b64) {
  const bin = atob(String(b64 || ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
export function makeApi(store, ag) {
  const prefix = 'script:';
  return {
    device: {
      status: async function () {
        if (!ag || !ag.device || !ag.device.status) throw new Error('api.device.status unavailable outside the AntiGem app');
        return await ag.device.status();
      },
      info: async function () {
        if (!ag || !ag.device || !ag.device.info) throw new Error('api.device.info unavailable outside the AntiGem app');
        return await ag.device.info();
      },
    },
    storage: {
      get: function (k, fb) { return store.get(prefix + k, fb); },
      set: function (k, v) { store.set(prefix + k, v); },
      remove: function (k) { store.remove(prefix + k); },
      keys: function () {
        const all = typeof store.keys === 'function' ? store.keys() : [];
        return all.filter(function (k) { return String(k).startsWith(prefix); }).map(function (k) { return String(k).slice(prefix.length); });
      },
    },
    ui: {
      toast: function (text) {
        if (ag && ag.ui && ag.ui.toast) ag.ui.toast(String(text));
        else console.log('toast:', text);
      },
    },
    clipboard: {
      copy: async function (text) {
        if (ag && ag.device && ag.device.copy) return await ag.device.copy(String(text));
        if (typeof navigator !== 'undefined' && navigator.clipboard) return await navigator.clipboard.writeText(String(text));
        throw new Error('clipboard unavailable');
      },
    },
    mcp: {
      list: async function (server) {
        if (!MCP_ALLOWED.includes(server)) throw new Error('api.mcp server not allowed: ' + server + ' (allowed: ' + MCP_ALLOWED.join(', ') + ')');
        if (!ag || !ag.mcp || !ag.mcp.list) throw new Error('api.mcp unavailable outside the AntiGem app');
        return await ag.mcp.list(server);
      },
      call: async function (server, tool, args) {
        if (!MCP_ALLOWED.includes(server)) throw new Error('api.mcp server not allowed: ' + server + ' (allowed: ' + MCP_ALLOWED.join(', ') + ')');
        if (!ag || !ag.mcp || !ag.mcp.call) throw new Error('api.mcp unavailable outside the AntiGem app');
        const r = await ag.mcp.call(server, tool, args || {});
        if (r && r.isError) {
          const t = (r.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('\n');
          throw new Error(t || ('MCP tool failed: ' + server + '/' + tool));
        }
        return r;
      },
    },
    haptic: function (kind) {
      if (!HAPTIC_KINDS.includes(kind)) throw new Error('unknown haptic kind: ' + kind + ' (use ' + HAPTIC_KINDS.join('|') + ')');
      if (ag && ag.device && ag.device.haptic) ag.device.haptic(kind);
    },
    sleep: function (ms) {
      const d = Math.max(0, Math.min(2000, Number(ms) || 0));
      return new Promise(function (r) { setTimeout(r, d); });
    },
    now: function () { return new Date().toISOString(); },
    base64: { encode: utf8ToB64, decode: b64ToUtf8 },
  };
}
export async function runScriptSource(src, api, pushLine, timeoutMs) {
  const limit = timeoutMs || SCRIPT_TIMEOUT_MS;
  const fakeConsole = {
    log: function () { pushLine('log', [...arguments].map(fmtValue).join(' ')); },
    info: function () { pushLine('log', [...arguments].map(fmtValue).join(' ')); },
    warn: function () { pushLine('warn', [...arguments].map(fmtValue).join(' ')); },
    error: function () { pushLine('error', [...arguments].map(fmtValue).join(' ')); },
  };
  const log = fakeConsole.log;
  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const fn = new AsyncFunction('api', 'console', 'log', '"use strict";\n' + String(src || ''));
    const timeout = new Promise(function (_, rej) {
      setTimeout(function () { rej(new Error('Script timed out after ' + limit + ' ms')); }, limit);
    });
    const result = await Promise.race([fn(api, fakeConsole, log), timeout]);
    if (result !== undefined) pushLine('ret', '↩ ' + fmtValue(result));
    return { ok: true };
  } catch (e) {
    pushLine('error', (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : e));
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}
export function seedScripts(now) {
  const t = now || Date.now();
  const mk = function (id, title, body, dt) {
    return { id, title, body, createdAt: t + dt, updatedAt: t + dt };
  };
  return [
    mk('seed-battery', 'Battery check', [
      'const s = await api.device.status();',
      'const b = s.battery || s;',
      "log('Level:', b.level, 'Charging:', b.charging, 'Saver:', b.saver);",
      "api.ui.toast('Battery: ' + Math.round(b.level <= 1 ? b.level * 100 : b.level) + '%');",
      'return b;',
    ].join('\n'), 0),
    mk('seed-counter', 'Storage counter', [
      "let n = api.storage.get('counter', 0) || 0;",
      'n++;',
      "api.storage.set('counter', n);",
      "log('Counter is now', n);",
      'return n;',
    ].join('\n'), 1),
    mk('seed-device', 'Device info + copy', [
      'const info = await api.device.info();',
      "const line = info.manufacturer + ' ' + info.model + ' · Android ' + info.android + ' · ' + info.locale;",
      'await api.clipboard.copy(line);',
      "api.haptic('success');",
      "log('Copied to clipboard:', line);",
      'return line;',
    ].join('\n'), 2),
  ];
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function fmtTime(ts) { return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }

function init() {
  let scripts = storage.get('autojs.scripts', null);
  if (!Array.isArray(scripts)) {
    scripts = seedScripts();
    storage.set('autojs.scripts', scripts);
  }
  let editingId = null;
  let currentTab = 'scripts';
  let running = false;
  let outputLines = [];
  let runHistory = storage.get('autojs.runHistory', []) || [];

  function saveScripts() { storage.set('autojs.scripts', scripts); }
  function msg(text, isErr) {
    const m = el('scriptMsg');
    m.textContent = text;
    m.classList.toggle('ok', !isErr);
  }
  function updateCharCount() {
    el('charCount').textContent = el('sBody').value.length + ' chars';
  }
  el('sBody').addEventListener('input', updateCharCount);

  function renderOutput() {
    const pane = el('outputPane');
    pane.innerHTML = '';
    if (!outputLines.length) {
      pane.appendChild(elem('div', 'out-line dim', 'No output yet — write a script and tap Run.'));
      return;
    }
    for (const l of outputLines) {
      const row = elem('div', 'out-line' + (l.level === 'log' ? '' : ' ' + l.level));
      const ts = elem('span', 'ts', fmtTime(l.at));
      row.append(ts, document.createTextNode(l.text));
      pane.appendChild(row);
    }
    pane.scrollTop = pane.scrollHeight;
  }
  function pushLine(level, text) {
    outputLines.push({ level, text: String(text), at: Date.now() });
    if (outputLines.length > 200) outputLines = outputLines.slice(-200);
    renderOutput();
  }
  el('clearOutputBtn').addEventListener('click', function () { outputLines = []; renderOutput(); });

  function recordRun(title, ok, durationMs) {
    runHistory.unshift({ at: Date.now(), title, ok, durationMs });
    runHistory = runHistory.slice(0, 50);
    storage.set('autojs.runHistory', runHistory);
    renderRuns();
  }
  function renderRuns() {
    const wrap = el('runHistoryList');
    if (!wrap) return;
    wrap.innerHTML = '';
    if (!runHistory.length) {
      wrap.appendChild(elem('p', 'ag-caption ag-muted', 'No runs yet.'));
      return;
    }
    for (const r of runHistory.slice(0, 20)) {
      const card = elem('div', 'ag-card ag-card-outlined script-card');
      const head = elem('div', 'script-head');
      const t = elem('span', 'script-title', r.title);
      const badge = elem('span', 'ag-badge ' + (r.ok ? 'ag-badge-success' : 'ag-badge'), r.ok ? 'ok' : 'failed');
      head.append(t, badge);
      const meta = elem('p', 'ag-caption ag-muted script-meta', new Date(r.at).toLocaleString() + ' · ' + r.durationMs + ' ms');
      card.append(head, meta);
      wrap.appendChild(card);
    }
  }
  el('clearRunsBtn').addEventListener('click', function () {
    runHistory = [];
    storage.remove('autojs.runHistory');
    renderRuns();
    toast('Run history cleared');
  });

  async function runCurrent() {
    if (running) return;
    const src = el('sBody').value;
    if (!src.trim()) { msg('Write some JavaScript first.', true); return; }
    running = true;
    const btn = el('runBtn');
    btn.disabled = true;
    btn.textContent = 'Running…';
    el('lastRunAt').textContent = 'running…';
    pushLine('dim', '— run started —');
    const started = Date.now();
    const runTitle = el('sTitle').value.trim() || 'unsaved script';
    const res = await runScriptSource(src, makeApi(storage, AG), pushLine, SCRIPT_TIMEOUT_MS);
    const secs = ((Date.now() - started) / 1000).toFixed(1);
    recordRun(runTitle, res.ok, Date.now() - started);
    pushLine(res.ok ? 'ret' : 'error', res.ok ? '— finished ok in ' + secs + 's —' : '— failed after ' + secs + 's —');
    el('lastRunAt').textContent = 'last run ' + fmtTime(Date.now());
    running = false;
    btn.disabled = false;
    btn.textContent = '▶ Run';
    if (AG && AG.device && AG.device.haptic) AG.device.haptic(res.ok ? 'success' : 'error');
  }
  el('runBtn').addEventListener('click', runCurrent);

  function clearForm() {
    editingId = null;
    el('sTitle').value = '';
    el('sBody').value = '';
    el('editorHeading').textContent = 'New script';
    updateCharCount();
    msg('', false);
  }
  el('newBtn').addEventListener('click', clearForm);
  el('saveBtn').addEventListener('click', function () {
    const title = el('sTitle').value.trim();
    const body = el('sBody').value;
    if (!title) { msg('Give the script a title.', true); el('sTitle').focus(); return; }
    if (!body.trim()) { msg('Script body is empty.', true); return; }
    if (body.length > MAX_SCRIPT_CHARS) { msg('Script is over ' + MAX_SCRIPT_CHARS + ' chars — trim it.', true); return; }
    const now = Date.now();
    if (editingId) {
      const s = scripts.find(function (x) { return x.id === editingId; });
      if (s) { s.title = title; s.body = body; s.updatedAt = now; }
      msg('Saved changes to “' + title + '”.', false);
    } else {
      const s = { id: 'script-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 6), title, body, createdAt: now, updatedAt: now };
      scripts.unshift(s);
      editingId = s.id;
      el('editorHeading').textContent = title;
      msg('Saved “' + title + '”.', false);
    }
    saveScripts();
    renderList();
    toast('Script saved');
  });

  function loadScript(id) {
    const s = scripts.find(function (x) { return x.id === id; });
    if (!s) return;
    editingId = id;
    el('sTitle').value = s.title;
    el('sBody').value = s.body;
    el('editorHeading').textContent = s.title;
    updateCharCount();
    msg('', false);
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('light');
  }
  function renderList() {
    const wrap = el('scriptList');
    wrap.innerHTML = '';
    const sorted = scripts.slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    el('scriptEmpty').hidden = sorted.length > 0;
    for (const s of sorted) {
      const card = elem('div', 'ag-card ag-card-outlined script-card');
      const head = elem('div', 'script-head');
      const title = elem('span', 'script-title', s.title);
      const badge = elem('span', 'ag-badge ag-badge-neutral', 'updated ' + new Date(s.updatedAt).toLocaleDateString());
      head.append(title, badge);
      const preview = elem('p', 'ag-caption ag-muted script-meta', String(s.body).split('\n')[0].slice(0, 90));
      const actions = elem('div', 'script-actions');
      const run = elem('button', 'ag-btn', '▶ Run');
      run.type = 'button';
      run.addEventListener('click', async function () { loadScript(s.id); await runCurrent(); });
      const edit = elem('button', 'ag-btn ag-btn-tonal', 'Edit');
      edit.type = 'button';
      edit.addEventListener('click', function () { loadScript(s.id); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      const del = elem('button', 'ag-btn ag-btn-danger icon-btn', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete ' + s.title);
      del.addEventListener('click', async function () {
        const ok = AG && AG.ui && AG.ui.confirm
          ? await AG.ui.confirm({ title: 'Delete this script?', message: s.title, ok: 'Delete', destructive: true })
          : confirm('Delete this script?');
        if (!ok) return;
        scripts = scripts.filter(function (x) { return x.id !== s.id; });
        saveScripts();
        if (editingId === s.id) clearForm();
        renderList();
        toast('Deleted');
      });
      const exportBtn = elem('button', 'ag-btn ag-btn-tonal', '⭳ .js');
      exportBtn.type = 'button';
      exportBtn.setAttribute('aria-label', 'Export ' + s.title + ' as a .js file into data/scripts');
      exportBtn.addEventListener('click', async function () {
        if (!AG || !AG.fs || !AG.fs.write) { msg('File export needs the AntiGem app (AntiGem.fs).', true); return; }
        const file = slugifyFilename(s.title);
        try {
          await AG.fs.write('data/scripts/' + file, s.body);
          msg('Exported to data/scripts/' + file + ' — find it in this app data folder or re-import it below.', false);
          toast('Exported ' + file);
        } catch (e) { msg('Export failed: ' + (e && e.message ? e.message : e), true); }
      });
      actions.append(run, edit, exportBtn, del);
      card.append(head, preview, actions);
      wrap.appendChild(card);
    }
  }

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'scripts') { showTab('scripts'); return true; }
      return false;
    });
  }

  el('importDataBtn').addEventListener('click', async function () {
    if (!AG || !AG.fs || !AG.fs.list || !AG.fs.read) { msg('Import needs the AntiGem app (AntiGem.fs).', true); return; }
    let entries = [];
    try { entries = await AG.fs.list('data/scripts'); }
    catch (e) { msg('No data/scripts folder yet — export a script (.js button on a card) first.', false); return; }
    const files = (entries || []).filter(function (e2) {
      return e2 && String(e2.name || '').toLowerCase().endsWith('.js') && (e2.isFile || e2.type === 'file');
    });
    if (!files.length) { msg('No .js files found in data/scripts.', false); return; }
    let added = 0, skipped = 0;
    const now = Date.now();
    for (const f of files) {
      const path = String(f.path || '').startsWith('data/') ? f.path : 'data/scripts/' + f.name;
      let body = '';
      try { body = await AG.fs.read(path); } catch (e) { continue; }
      const title = String(f.name).replace(/\.js$/i, '').replace(/[-_]+/g, ' ').trim() || 'Imported script';
      if (scripts.some(function (x) { return x.title.toLowerCase() === title.toLowerCase(); })) { skipped++; continue; }
      scripts.unshift({ id: 'script-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 6) + '-' + added, title, body: String(body), createdAt: now, updatedAt: now });
      added++;
    }
    if (added) saveScripts();
    renderList();
    msg('Imported ' + added + ' script(s) from data/scripts; skipped ' + skipped + ' already-present title(s).', false);
    if (added) toast('Imported ' + added + ' scripts');
  });

  globalThis.__scriptbox = {
    state: function () { return { scripts: scripts.length, editingId, running, titles: scripts.map(function (s) { return s.title; }) }; },
    runCurrent: runCurrent,
  };

  renderList();
  renderRuns();
  updateCharCount();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
