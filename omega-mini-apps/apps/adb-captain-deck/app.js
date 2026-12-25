// ADB Captain Deck — wireless ADB / Shizuku command builder inspired by ADB Captain 1.7.
// Builds real adb shell command strings (dictionary templates mirrored from the
// original's command set: wireless pairing/status, thermal/battery dumpsys,
// pm package commands, screencap...), saves macros, packages and a run log.
// Execution happens in the user's own ADB/Shizuku shell — this WebView never
// runs shell commands and declares no permissions. Offline only.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const CATEGORIES = ['Connection', 'Device', 'Packages', 'Apps', 'Settings', 'Media', 'Logs', 'Power'];
export const COMMANDS = [
  { id: 'devices', cat: 'Connection', title: 'List devices', tpl: 'adb devices -l', desc: 'Show connected devices and their state (device/unauthorized/offline).' },
  { id: 'tcpip', cat: 'Connection', title: 'Switch to TCP/IP', tpl: 'adb tcpip {port}', desc: 'Restart adbd listening on TCP port (USB connection required first).', params: ['port'] },
  { id: 'connect', cat: 'Connection', title: 'Connect over Wi-Fi', tpl: 'adb connect {ip}:{port}', desc: 'Connect to a device already switched to TCP/IP or shown on the Wireless debugging screen.', params: ['ip', 'port'] },
  { id: 'disconnect', cat: 'Connection', title: 'Disconnect', tpl: 'adb disconnect {ip}:{port}', desc: 'Drop one Wi-Fi connection.', params: ['ip', 'port'] },
  { id: 'wireless-status', cat: 'Settings', title: 'Wireless ADB status', tpl: 'adb shell settings get global adb_enabled; adb shell settings get global adb_wifi_enabled', desc: 'Check the adb_enabled / adb_wifi_enabled globals.' },
  { id: 'adb-enable', cat: 'Settings', title: 'Enable USB debugging flag', tpl: 'adb shell settings put global adb_enabled 1', desc: 'Set adb_enabled=1.', danger: true },
  { id: 'model', cat: 'Device', title: 'Device model', tpl: 'adb shell getprop ro.product.model; adb shell getprop ro.build.version.release', desc: 'Model name and Android version.' },
  { id: 'battery', cat: 'Device', title: 'Battery status', tpl: 'adb shell dumpsys battery', desc: 'Level, charging state, temperature and health.' },
  { id: 'thermal', cat: 'Device', title: 'Thermal service', tpl: 'adb shell dumpsys thermalservice | head -30', desc: 'Thermal headroom and throttling status (first 30 lines).' },
  { id: 'wm-size', cat: 'Device', title: 'Display size', tpl: 'adb shell wm size', desc: 'Current override / physical screen size.' },
  { id: 'list-pkgs', cat: 'Packages', title: 'List third-party packages', tpl: 'adb shell pm list packages -3', desc: 'All user-installed package names, one per line.' },
  { id: 'pkg-path', cat: 'Packages', title: 'Package APK path', tpl: 'adb shell pm path {pkg}', desc: 'Path(s) of the APK(s) on device for a package.', params: ['pkg'] },
  { id: 'pkg-dump', cat: 'Packages', title: 'Package dump', tpl: 'adb shell dumpsys package {pkg} | head -60', desc: 'Version, permissions, components for a package (first 60 lines).', params: ['pkg'] },
  { id: 'pkg-clear', cat: 'Packages', title: 'Clear app data', tpl: 'adb shell pm clear {pkg}', desc: 'Wipe the app\u2019s data and cache. Acts immediately.', params: ['pkg'], danger: true },
  { id: 'pkg-disable', cat: 'Packages', title: 'Disable app (user 0)', tpl: 'adb shell pm disable-user --user 0 {pkg}', desc: 'Disable a package for user 0 without uninstalling. Acts immediately.', params: ['pkg'], danger: true },
  { id: 'open-app', cat: 'Apps', title: 'Launch app', tpl: 'adb shell monkey -p {pkg} -c android.intent.category.LAUNCHER 1', desc: 'Cold-launch the app\u2019s launcher activity.', params: ['pkg'] },
  { id: 'force-stop', cat: 'Apps', title: 'Force-stop app', tpl: 'adb shell am force-stop {pkg}', desc: 'Stop the app process immediately.', params: ['pkg'] },
  { id: 'screencap', cat: 'Media', title: 'Screenshot to device', tpl: 'adb shell screencap -p /sdcard/adb_captain_screen.png', desc: 'Capture the current screen to /sdcard on the device.' },
  { id: 'pull-screen', cat: 'Media', title: 'Pull screenshot', tpl: 'adb pull /sdcard/adb_captain_screen.png ./screen.png', desc: 'Copy the screenshot from device to the host working directory.' },
  { id: 'logcat', cat: 'Logs', title: 'Logcat dump', tpl: 'adb shell logcat -d | head -100', desc: 'Recent log buffer, first 100 lines.' },
  { id: 'logcat-file', cat: 'Logs', title: 'Logcat to file', tpl: 'adb shell logcat -d > adb_log.txt', desc: 'Save the full log buffer to a host file.' },
  { id: 'bugreport', cat: 'Logs', title: 'Bug report', tpl: 'adb bugreport ./bugreport.zip', desc: 'Full device bug report (large; allow time).' },
  { id: 'reboot', cat: 'Power', title: 'Reboot device', tpl: 'adb reboot', desc: 'Reboot the connected device now.', danger: true },
];
export const DEFAULT_PORT = '5555';
export const DEFAULT_PACKAGES = [
  { pkg: 'com.android.settings', label: 'Settings (sample)' },
  { pkg: 'com.google.android.apps.docs.editors.docs', label: 'Google Docs (sample)' },
  { pkg: 'com.spotify.music', label: 'Example app (sample)' },
];
const PKG_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;
const HOST_RE = /^[A-Za-z0-9._-]+$/;

export function validatePackage(pkg) {
  return PKG_RE.test(String(pkg ?? '').trim());
}
export function getCommand(id) {
  return COMMANDS.find(c => c.id === id) || null;
}
export function searchCommands(query, cat) {
  const q = String(query ?? '').trim().toLowerCase();
  return COMMANDS.filter(c => {
    if (cat && c.cat !== cat) return false;
    if (!q) return true;
    return (c.title + ' ' + c.tpl + ' ' + c.desc + ' ' + c.cat).toLowerCase().includes(q);
  });
}
/** Build a concrete command string from a dictionary template + params. */
export function buildCommand(cmdId, params) {
  const cmd = getCommand(cmdId);
  if (!cmd) return { ok: false, error: 'Unknown command: ' + cmdId, command: '', danger: false, missing: [] };
  const p = params || {};
  const pkg = String(p.pkg || '').trim();
  const ip = String(p.ip || '').trim();
  const port = String(p.port || '').trim() || DEFAULT_PORT;
  const missing = [];
  if (cmd.params && cmd.params.includes('pkg') && !pkg) missing.push('pkg');
  if (cmd.params && cmd.params.includes('ip') && !ip) missing.push('ip');
  if (missing.length) return { ok: false, error: 'Missing: ' + missing.join(', '), command: '', danger: !!cmd.danger, missing };
  if (pkg && !validatePackage(pkg)) return { ok: false, error: 'Invalid package name: ' + pkg, command: '', danger: !!cmd.danger, missing: [] };
  if (ip && !HOST_RE.test(ip)) return { ok: false, error: 'Invalid IP/host: ' + ip, command: '', danger: !!cmd.danger, missing: [] };
  if (!/^\d{1,5}$/.test(port)) return { ok: false, error: 'Invalid port: ' + port, command: '', danger: !!cmd.danger, missing: [] };
  const command = cmd.tpl
    .replaceAll('{pkg}', pkg)
    .replaceAll('{ip}', ip)
    .replaceAll('{port}', port);
  return { ok: true, command, danger: !!cmd.danger, missing: [], title: cmd.title, cat: cmd.cat };
}
export function macroToText(macro) {
  const lines = ['# Macro: ' + (macro.name || '(unnamed)'), '# steps: ' + (macro.steps || []).length];
  for (const s of macro.steps || []) lines.push(s.command);
  return lines.join('\n') + '\n';
}
export function logToText(log) {
  const lines = ['# ADB Captain log export', '# entries: ' + (log || []).length, ''];
  for (const e of log || []) lines.push(`[${String(e.ts || '').slice(0, 19).replace('T', ' ')}]${e.mode ? ' (' + e.mode + ')' : ''} ${e.command}`);
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what = 'Copied') {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('copy unavailable');
    AG?.device?.haptic?.('success');
    toast(what);
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press the text to select it manually');
  }
}
function uid() { return 'id' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

function init() {
  let packages = storage.get('packages', null);
  if (!Array.isArray(packages)) { packages = DEFAULT_PACKAGES.map(p => ({ ...p })); storage.set('packages', packages); }
  let macros = storage.get('macros', []) || [];
  let log = storage.get('log', []) || [];
  let draft = []; // macro draft steps: {cmdId, command}
  let currentTab = 'commands';

  const $ = {
    cmdSel: el('cmdSel'), cmdDesc: el('cmdDesc'), pkgText: el('pkgText'), ipText: el('ipText'), portText: el('portText'),
    preview: el('cmdPreview'), msg: el('builderMsg'), dangerNote: el('dangerNote'),
    dictSearch: el('dictSearch'), dictCat: el('dictCat'), dictList: el('dictList'),
    pkgChips: el('pkgChips'), pkgList: el('pkgList'),
  };

  function currentParams() {
    return { pkg: $.pkgText.value, ip: $.ipText.value, port: $.portText.value };
  }
  function currentBuild() { return buildCommand($.cmdSel.value, currentParams()); }

  function refreshPreview() {
    const cmd = getCommand($.cmdSel.value);
    $.cmdDesc.textContent = cmd ? `${cmd.cat} · ${cmd.desc}` : '';
    const b = currentBuild();
    $.preview.textContent = b.ok ? b.command : (b.error + ' — fill the highlighted params above.');
    $.dangerNote.hidden = !(b.danger && b.ok);
    $.msg.textContent = '';
    $.msg.classList.remove('ok');
    return b;
  }

  function renderCmdSelect() {
    $.cmdSel.innerHTML = '';
    for (const c of COMMANDS) {
      const o = document.createElement('option');
      o.value = c.id;
      o.textContent = `${c.title} — ${c.tpl}`;
      $.cmdSel.appendChild(o);
    }
    const catSel = $.dictCat;
    for (const cat of CATEGORIES) {
      const o = document.createElement('option');
      o.value = cat; o.textContent = cat;
      catSel.appendChild(o);
    }
  }

  function renderDict() {
    const list = searchCommands($.dictSearch.value, $.dictCat.value);
    $.dictList.innerHTML = '';
    for (const c of list) {
      const row = document.createElement('div'); row.className = 'cmd-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = c.title;
      const badge = document.createElement('span'); badge.className = 'ag-badge ag-badge-neutral';
      badge.textContent = c.cat;
      const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = c.tpl;
      txt.append(strong, document.createTextNode(' '), badge, sub);
      const use = document.createElement('button');
      use.type = 'button'; use.className = 'ag-btn ag-btn-tonal'; use.textContent = 'Use';
      use.addEventListener('click', () => {
        $.cmdSel.value = c.id;
        refreshPreview();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        AG?.device?.haptic?.('selection');
      });
      row.append(txt, use);
      if (c.danger) {
        const d = document.createElement('span'); d.className = 'ag-badge danger-badge'; d.textContent = '⚠ state-changing';
        txt.appendChild(d);
      }
      $.dictList.appendChild(row);
    }
    el('dictEmpty').hidden = list.length > 0;
  }

  function renderPkgChips() {
    $.pkgChips.innerHTML = '';
    for (const p of packages) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ag-btn ag-btn-tonal'; b.textContent = p.label || p.pkg;
      b.addEventListener('click', () => { $.pkgText.value = p.pkg; refreshPreview(); });
      $.pkgChips.appendChild(b);
    }
  }

  function renderPackages() {
    $.pkgList.innerHTML = '';
    for (const p of packages) {
      const row = document.createElement('div'); row.className = 'pkg-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = p.label || p.pkg;
      const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = p.pkg;
      txt.append(strong, sub);
      const use = document.createElement('button');
      use.type = 'button'; use.className = 'ag-btn ag-btn-tonal'; use.textContent = 'Use';
      use.addEventListener('click', () => { $.pkgText.value = p.pkg; showTab('commands'); refreshPreview(); });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove package');
      del.addEventListener('click', async () => {
        const okDel = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Remove this package?', message: p.pkg, ok: 'Remove', destructive: true })
          : confirm('Remove ' + p.pkg + '?');
        if (!okDel) return;
        packages = packages.filter(x => x.pkg !== p.pkg);
        storage.set('packages', packages);
        renderPackages(); renderPkgChips(); toast('Package removed');
      });
      row.append(txt, use, del);
      $.pkgList.appendChild(row);
    }
    el('pkgEmpty').hidden = packages.length > 0;
  }

  function renderDraft() {
    const wrap = el('macroDraftList');
    wrap.innerHTML = '';
    draft.forEach((s, i) => {
      const row = document.createElement('div'); row.className = 'step-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const n = document.createElement('b'); n.textContent = (i + 1) + '. ';
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = s.command;
      txt.append(n, sub);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove step');
      del.addEventListener('click', () => { draft.splice(i, 1); renderDraft(); });
      row.append(txt, del);
      wrap.appendChild(row);
    });
    el('macroDraftEmpty').hidden = draft.length > 0;
  }

  function renderMacros() {
    const wrap = el('macroList');
    wrap.innerHTML = '';
    for (const m of macros) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined macro-card';
      const title = document.createElement('div'); title.className = 'ag-card-title'; title.textContent = m.name;
      const steps = document.createElement('div'); steps.className = 'macro-steps';
      steps.textContent = (m.steps || []).map((s, i) => `${i + 1}. ${s.command}`).join('\n');
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const run = document.createElement('button');
      run.type = 'button'; run.className = 'ag-btn'; run.textContent = '▶ Log all steps';
      run.addEventListener('click', () => {
        const ts = new Date().toISOString();
        for (const s of m.steps || []) log.push({ ts, mode: 'macro:' + m.name, command: s.command });
        storage.set('log', log);
        renderLog();
        AG?.device?.haptic?.('success');
        toast(`Macro logged (${(m.steps || []).length} steps) — see Log tab`);
      });
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy script';
      copy.addEventListener('click', () => copyText(macroToText(m), 'Macro script copied'));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger'; del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        const okDel = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Delete this macro?', message: m.name, ok: 'Delete', destructive: true })
          : confirm('Delete macro ' + m.name + '?');
        if (!okDel) return;
        macros = macros.filter(x => x.id !== m.id);
        storage.set('macros', macros);
        renderMacros(); toast('Macro deleted');
      });
      actions.append(run, copy, del);
      card.append(title, steps, actions);
      wrap.appendChild(card);
    }
    el('macroEmpty').hidden = macros.length > 0;
  }

  function renderLog() {
    el('logPreview').textContent = log.length
      ? log.map(e => `[${String(e.ts || '').slice(0, 19).replace('T', ' ')}]${e.mode ? ' (' + e.mode + ')' : ''} ${e.command}`).join('\n')
      : 'Log is empty.';
    el('logStats').textContent = log.length ? `${log.length} entr${log.length === 1 ? 'y' : 'ies'} (this phone only)` : '';
  }

  // builder events
  for (const inp of [$.pkgText, $.ipText, $.portText, $.cmdSel]) {
    inp.addEventListener('input', refreshPreview);
    inp.addEventListener('change', refreshPreview);
  }
  el('copyCmdBtn').addEventListener('click', () => {
    const b = currentBuild();
    if (!b.ok) { $.msg.textContent = b.error; return; }
    copyText(b.command, 'Command copied');
  });
  el('logCmdBtn').addEventListener('click', () => {
    const b = currentBuild();
    if (!b.ok) { $.msg.textContent = b.error; $.msg.classList.remove('ok'); return; }
    log.push({ ts: new Date().toISOString(), mode: 'builder', command: b.command });
    storage.set('log', log);
    renderLog();
    $.msg.textContent = 'Logged. Run it from your ADB/Shizuku shell, then check the Log tab.';
    $.msg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Command logged');
  });
  el('addStepBtn').addEventListener('click', () => {
    const b = currentBuild();
    if (!b.ok) { $.msg.textContent = b.error; $.msg.classList.remove('ok'); return; }
    draft.push({ cmdId: $.cmdSel.value, command: b.command });
    renderDraft();
    $.msg.textContent = `Step ${draft.length} added to macro draft — open Macros to save.`;
    $.msg.classList.add('ok');
    toast('Step added to draft');
  });

  // dictionary events
  $.dictSearch.addEventListener('input', renderDict);
  $.dictCat.addEventListener('change', renderDict);

  // packages events
  el('addPkgBtn').addEventListener('click', () => {
    const pkg = el('newPkg').value.trim();
    const msg = el('pkgMsg');
    if (!validatePackage(pkg)) { msg.textContent = 'Enter a valid package name, e.g. com.spotify.music.'; msg.classList.remove('ok'); return; }
    if (packages.some(p => p.pkg === pkg)) { msg.textContent = 'That package is already in the list.'; msg.classList.remove('ok'); return; }
    packages.push({ pkg, label: el('newPkgLabel').value.trim() || pkg });
    storage.set('packages', packages);
    el('newPkg').value = ''; el('newPkgLabel').value = '';
    msg.textContent = 'Added ' + pkg; msg.classList.add('ok');
    renderPackages(); renderPkgChips();
    AG?.device?.haptic?.('success');
  });

  // macro events
  el('saveMacroBtn').addEventListener('click', () => {
    const msg = el('macroMsg');
    const name = el('macroName').value.trim();
    if (!name) { msg.textContent = 'Give the macro a name first.'; msg.classList.remove('ok'); return; }
    if (!draft.length) { msg.textContent = 'Draft is empty — add steps from the Commands tab.'; msg.classList.remove('ok'); return; }
    macros.unshift({ id: uid(), name, steps: draft.map(s => ({ ...s })), created_at: new Date().toISOString() });
    storage.set('macros', macros);
    draft = [];
    el('macroName').value = '';
    renderDraft(); renderMacros();
    msg.textContent = 'Macro saved: ' + name; msg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Macro saved');
  });
  el('clearDraftBtn').addEventListener('click', () => { draft = []; renderDraft(); });

  // log events
  el('copyLogBtn').addEventListener('click', () => copyText(logToText(log), 'Log export copied'));
  el('clearLogBtn').addEventListener('click', async () => {
    const okClear = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Clear the run log?', message: `${log.length} entr${log.length === 1 ? 'y' : 'ies'} will be removed.`, ok: 'Clear', destructive: true })
      : confirm('Clear the run log?');
    if (!okClear) return;
    log = [];
    storage.set('log', log);
    renderLog(); toast('Log cleared');
  });

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(pn => { pn.hidden = pn.id !== `tab-${tab}`; });
    document.querySelectorAll('.ag-navbar-item').forEach(b => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(b =>
    b.addEventListener('click', () => { showTab(b.dataset.tab); AG?.device?.haptic?.('selection'); }));
  if (AG?.onBack) {
    AG.onBack(() => {
      if (currentTab !== 'commands') { showTab('commands'); return true; }
      return false;
    });
  }

  globalThis.__adbCaptainDeck = {
    buildCommand, searchCommands, validatePackage, macroToText, logToText,
    state: () => ({ commands: COMMANDS.length, packages: packages.length, macros: macros.length, log: log.length, draft: draft.length }),
    preview: () => $.preview.textContent,
    storedLog: () => log,
  };

  renderCmdSelect();
  $.cmdSel.value = 'devices';
  renderDict();
  renderPkgChips();
  renderPackages();
  renderDraft();
  renderMacros();
  renderLog();
  refreshPreview();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
