// QuickTile Commands — copyable adb/Shizuku `settings get/put` commands for
// the secure settings QuickTile Settings tiles toggle (Private DNS, USB
// debugging, Wi-Fi scan throttling, animations...). This app never writes
// settings itself; commands run from a shell the user controls.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const ENTRIES = [
  { id: 'private-dns', name: 'Private DNS mode', category: 'Connectivity', ns: 'global', key: 'private_dns_mode', desc: 'Off, opportunistic (encrypt when the server allows), or strict on (requires the hostname from the Builder tab).', values: [{ label: 'off', value: 'off' }, { label: 'on (strict)', value: 'on' }, { label: 'opportunistic', value: 'opportunistic' }] },
  { id: 'usb-debugging', name: 'USB debugging', category: 'Developer', ns: 'global', key: 'adb_enabled', desc: 'Enables adb over USB/wireless. Security-sensitive: anyone with cable/session access gets shell.', values: [{ label: 'Off', value: '0' }, { label: 'On', value: '1' }], caution: true },
  { id: 'wifi-scan', name: 'Wi-Fi scanning always on', category: 'Connectivity', ns: 'global', key: 'wifi_scan_always_enabled', desc: 'Allow Wi-Fi scans even with Wi-Fi turned off (used by location services).', values: [{ label: 'Off', value: '0' }, { label: 'On', value: '1' }] },
  { id: 'stay-awake', name: 'Stay awake while plugged in', category: 'Developer', ns: 'global', key: 'stay_on_while_plugged_in', desc: 'Bitmask: 1=AC, 2=USB, 4=wireless charging, summed. 7 = any charger. Screen stays on while charging.', values: [{ label: 'Never', value: '0' }, { label: 'AC only', value: '1' }, { label: 'USB only', value: '2' }, { label: 'Wireless only', value: '4' }, { label: 'Any charger', value: '7' }] },
  { id: 'show-touches', name: 'Show taps', category: 'Developer', ns: 'system', key: 'show_touches', desc: 'Visual feedback for every touch (developer option).', values: [{ label: 'Off', value: '0' }, { label: 'On', value: '1' }] },
  { id: 'dont-keep', name: "Don't keep activities", category: 'Developer', ns: 'global', key: 'always_finish_activities', desc: 'Destroy each activity as soon as the user leaves it. Powerful for testing, can feel broken in everyday use.', values: [{ label: 'Off', value: '0' }, { label: 'On', value: '1' }], caution: true },
  { id: 'window-anim', name: 'Window animation scale', category: 'Developer', ns: 'global', key: 'window_animation_scale', desc: 'Window open/close animation multiplier. 0 disables window animations.', values: [{ label: '0 (off)', value: '0' }, { label: '0.5×', value: '0.5' }, { label: '1×', value: '1' }, { label: '1.5×', value: '1.5' }] },
  { id: 'transition-anim', name: 'Transition animation scale', category: 'Developer', ns: 'global', key: 'transition_animation_scale', desc: 'Activity transition animation multiplier.', values: [{ label: '0 (off)', value: '0' }, { label: '0.5×', value: '0.5' }, { label: '1×', value: '1' }, { label: '1.5×', value: '1.5' }] },
  { id: 'animator-scale', name: 'Animator duration scale', category: 'Developer', ns: 'global', key: 'animator_duration_scale', desc: 'Property animator duration multiplier.', values: [{ label: '0 (off)', value: '0' }, { label: '0.5×', value: '0.5' }, { label: '1×', value: '1' }, { label: '1.5×', value: '1.5' }] },
  { id: 'night-mode', name: 'Dark theme (night mode)', category: 'Display', ns: 'secure', key: 'ui_night_mode', desc: '0 = auto, 1 = always light, 2 = always dark. Exact auto behaviour can vary by ROM.', values: [{ label: 'Auto', value: '0' }, { label: 'Light', value: '1' }, { label: 'Dark', value: '2' }] },
  { id: 'screen-timeout', name: 'Screen timeout', category: 'Display', ns: 'system', key: 'screen_off_timeout', desc: 'Idle time before the screen sleeps, in milliseconds.', values: [{ label: '15 s', value: '15000' }, { label: '30 s', value: '30000' }, { label: '1 min', value: '60000' }, { label: '2 min', value: '120000' }, { label: '10 min', value: '600000' }, { label: '30 min', value: '1800000' }] },
  { id: 'heads-up', name: 'Heads-up notifications', category: 'System', ns: 'secure', key: 'heads_up_notifications_enabled', desc: 'Peek/pop-up notification banners.', values: [{ label: 'Off', value: '0' }, { label: 'On', value: '1' }] },
  { id: 'mobile-data-always', name: 'Mobile data always active', category: 'Connectivity', ns: 'global', key: 'mobile_data_always_on', desc: 'Keep mobile data connected even on Wi-Fi (dual-SIM/VoLTE standby behaviour).', values: [{ label: 'Off', value: '0' }, { label: 'On', value: '1' }] },
  { id: 'wifi-sleep', name: 'Wi-Fi sleep policy', category: 'Connectivity', ns: 'global', key: 'wifi_sleep_policy', desc: '0 = default (sleep policy by ROM), 1 = sleep only when unplugged, 2 = never sleep.', values: [{ label: 'Default', value: '0' }, { label: 'Sleep when unplugged', value: '1' }, { label: 'Never sleep', value: '2' }] },
];

export const NAMESPACES = ['global', 'system', 'secure'];
const KEY_RE = /^[a-z0-9_]+$/;
const HOST_RE = /^(?=.{1,253}$)[A-Za-z0-9_]([A-Za-z0-9_-]*[A-Za-z0-9_])?(\.[A-Za-z0-9_]([A-Za-z0-9_-]*[A-Za-z0-9_])?)+$/;

export function validateKey(key) { return KEY_RE.test(String(key || '')); }
export function validateHostname(host) { return HOST_RE.test(String(host || '').trim()); }
export function buildGetCommand(ns, key) { return 'settings get ' + ns + ' ' + key; }
export function buildPutCommand(ns, key, value) {
  if (!NAMESPACES.includes(ns)) throw new Error('namespace must be global, system or secure');
  if (!validateKey(key)) throw new Error('key must be lowercase letters/digits/underscore');
  const v = String(value ?? '');
  if (!v || /\s/.test(v) || /[;|&$`<>\\]/.test(v)) throw new Error('value must be a single shell-safe token (no spaces or shell metacharacters)');
  return 'settings put ' + ns + ' ' + key + ' ' + v;
}
export function dnsCommands(mode, hostname) {
  const m = String(mode || '');
  if (!['off', 'on', 'opportunistic'].includes(m)) return { error: 'mode must be off, on, or opportunistic' };
  const lines = [buildGetCommand('global', 'private_dns_mode')];
  if (m === 'on') {
    if (!validateHostname(hostname)) return { error: 'Strict "on" mode needs a valid resolver hostname (e.g. dns.google).' };
    lines.push(buildPutCommand('global', 'private_dns_mode', 'on'));
    lines.push(buildPutCommand('global', 'private_dns_specifier', String(hostname).trim()));
    lines.push(buildGetCommand('global', 'private_dns_specifier'));
  } else if (m === 'opportunistic') {
    lines.push(buildPutCommand('global', 'private_dns_mode', 'opportunistic'));
    if (String(hostname || '').trim()) {
      if (!validateHostname(hostname)) return { error: 'Hostname looks invalid (letters/digits/hyphen/dot labels).' };
      lines.push(buildPutCommand('global', 'private_dns_specifier', String(hostname).trim()));
    }
  } else {
    lines.push(buildPutCommand('global', 'private_dns_mode', 'off'));
  }
  return { lines };
}
export function entryMatches(e, q) {
  const needle = String(q || '').trim().toLowerCase();
  if (!needle) return true;
  return (e.name + ' ' + e.ns + '.' + e.key + ' ' + e.category + ' ' + e.desc).toLowerCase().includes(needle);
}
export function filterEntries(entries, opts) {
  const o = opts || {};
  return (entries || []).filter(function (e) {
    if (o.category && o.category !== 'all' && e.category !== o.category) return false;
    if (o.favOnly && !(o.favs && o.favs[e.id])) return false;
    return entryMatches(e, o.q || '');
  });
}
export function categoriesPresent(entries) {
  const seen = [];
  for (const e of entries || []) if (!seen.includes(e.category)) seen.push(e.category);
  return seen;
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what) {
  try {
    if (AG && AG.device && AG.device.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('no clipboard');
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('success');
    toast(what || 'Copied');
  } catch (e) { toast('Copy failed — long-press the command to copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function init() {
  let favs = storage.get('quicktile.favs', {}) || {};
  let selections = storage.get('quicktile.selections', {}) || {};
  let activeCat = 'all';
  let currentTab = 'commands';
  let dnsMode = 'on';

  function saveFavs() { storage.set('quicktile.favs', favs); }
  function saveSelections() { storage.set('quicktile.selections', selections); }
  function selectedValue(e) {
    const v = selections[e.id];
    return e.values.some(function (x) { return x.value === v; }) ? v : e.values[0].value;
  }

  function entryCard(e) {
    const card = elem('div', 'ag-card ag-card-outlined entry-card');
    const head = elem('div', 'entry-head');
    const title = elem('span', 'entry-title', e.name);
    const fav = elem('button', 'ag-btn ag-btn-tonal fav-btn' + (favs[e.id] ? ' is-fav' : ''), favs[e.id] ? '★' : '☆');
    fav.type = 'button';
    fav.setAttribute('aria-label', (favs[e.id] ? 'Unfavorite ' : 'Favorite ') + e.name);
    fav.addEventListener('click', function () {
      if (favs[e.id]) delete favs[e.id]; else favs[e.id] = true;
      saveFavs();
      if (AG && AG.device && AG.device.haptic) AG.device.haptic('light');
      renderDirectory();
    });
    head.append(title, fav);
    const keyLine = elem('div', 'entry-key ag-selectable', e.ns + '.' + e.key);
    const meta = elem('div', 'entry-meta');
    meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', e.category));
    if (e.caution) meta.appendChild(elem('span', 'ag-badge danger-badge', '⚠ care'));
    const desc = elem('p', 'ag-body-s entry-desc', e.desc);
    const chips = elem('div', 'ag-chips value-chips');
    const cmdBox = elem('pre', 'cmd-pre ag-selectable');
    const refreshCmd = function () {
      cmdBox.textContent = buildGetCommand(e.ns, e.key) + '\n' + buildPutCommand(e.ns, e.key, selectedValue(e));
    };
    for (const v of e.values) {
      const chip = elem('button', 'ag-chip' + (v.value === selectedValue(e) ? ' is-selected' : ''), v.label);
      chip.type = 'button';
      chip.setAttribute('aria-pressed', String(v.value === selectedValue(e)));
      chip.addEventListener('click', function () {
        selections[e.id] = v.value;
        saveSelections();
        renderDirectory();
      });
      chips.appendChild(chip);
    }
    refreshCmd();
    const actions = elem('div', 'entry-actions');
    const copyPut = elem('button', 'ag-btn', 'Copy put');
    copyPut.type = 'button';
    copyPut.addEventListener('click', function () { copyText(buildPutCommand(e.ns, e.key, selectedValue(e)), 'Put command copied'); });
    const copyGet = elem('button', 'ag-btn ag-btn-tonal', 'Copy get');
    copyGet.type = 'button';
    copyGet.addEventListener('click', function () { copyText(buildGetCommand(e.ns, e.key), 'Get command copied'); });
    actions.append(copyPut, copyGet);
    card.append(head, keyLine, meta, desc, chips, cmdBox, actions);
    return card;
  }

  function renderDirectory() {
    const visible = filterEntries(ENTRIES, { q: el('searchInput').value, category: activeCat, favOnly: el('favOnly').checked, favs });
    const wrap = el('entryList');
    wrap.innerHTML = '';
    el('entryEmpty').hidden = visible.length > 0;
    for (const e of visible) wrap.appendChild(entryCard(e));
    el('cmdStats').textContent = visible.length + ' of ' + ENTRIES.length + ' settings' + (Object.keys(favs).length ? ' · ' + Object.keys(favs).length + ' favorites' : '');
  }
  function renderCats() {
    const wrap = el('catChips');
    wrap.innerHTML = '';
    for (const c of ['all', ...categoriesPresent(ENTRIES)]) {
      const b = elem('button', 'ag-chip' + (c === activeCat ? ' is-selected' : ''), c === 'all' ? 'All' : c);
      b.type = 'button';
      b.dataset.cat = c;
      b.setAttribute('aria-pressed', String(c === activeCat));
      b.addEventListener('click', function () { activeCat = c; renderCats(); renderDirectory(); });
      wrap.appendChild(b);
    }
  }
  el('searchInput').addEventListener('input', renderDirectory);
  el('favOnly').addEventListener('change', renderDirectory);

  // Private DNS builder
  function renderDns() {
    document.querySelectorAll('#dnsModeChips .ag-chip').forEach(function (b) {
      const on = b.dataset.mode === dnsMode;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const r = dnsCommands(dnsMode, el('dnsHost').value);
    const msgEl = el('dnsMsg');
    if (r.error) {
      el('dnsOut').textContent = r.error;
      msgEl.textContent = r.error;
      msgEl.classList.remove('ok');
      return null;
    }
    msgEl.textContent = '';
    const text = r.lines.join('\n');
    el('dnsOut').textContent = text;
    return text;
  }
  document.querySelectorAll('#dnsModeChips .ag-chip').forEach(function (b) {
    b.addEventListener('click', function () { dnsMode = b.dataset.mode; renderDns(); });
  });
  el('dnsHost').addEventListener('input', renderDns);
  el('copyDnsBtn').addEventListener('click', function () {
    const text = renderDns();
    if (text) copyText(text, 'Private DNS commands copied');
  });

  // Custom builder
  function renderCustom() {
    const ns = el('cbNs').value;
    const key = el('cbKey').value.trim();
    const value = el('cbValue').value.trim();
    const msgEl = el('cbMsg');
    if (!key || !value) {
      el('cbOut').textContent = 'Fill the fields to build commands.';
      msgEl.textContent = '';
      return;
    }
    try {
      const get = buildGetCommand(ns, key);
      const put = buildPutCommand(ns, key, value);
      el('cbOut').textContent = get + '\n' + put;
      msgEl.textContent = '';
    } catch (e) {
      el('cbOut').textContent = e.message;
      msgEl.textContent = e.message;
    }
  }
  for (const id of ['cbNs', 'cbKey', 'cbValue']) el(id).addEventListener('input', renderCustom);
  el('cbCopyPutBtn').addEventListener('click', function () {
    try { copyText(buildPutCommand(el('cbNs').value, el('cbKey').value.trim(), el('cbValue').value.trim()), 'Put command copied'); }
    catch (e) { el('cbMsg').textContent = e.message; }
  });
  el('cbCopyGetBtn').addEventListener('click', function () {
    const key = el('cbKey').value.trim();
    if (!validateKey(key)) { el('cbMsg').textContent = 'Key must be lowercase letters/digits/underscore.'; return; }
    copyText(buildGetCommand(el('cbNs').value, key), 'Get command copied');
  });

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
      if (currentTab !== 'commands') { showTab('commands'); return true; }
      return false;
    });
  }

  globalThis.__quicktile = {
    state: function () { return { entries: ENTRIES.length, favs: Object.keys(favs), selections: { ...selections } }; },
    dnsMode: function () { return dnsMode; },
  };

  renderCats();
  renderDirectory();
  renderDns();
  renderCustom();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
