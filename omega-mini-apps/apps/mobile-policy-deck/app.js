// Mobile Policy Deck — two-config companion:
// (1) Certificate PinningPolicy builder for com.portal.security skeleton
//     (host + primary/backup SPKI SHA-256 pins + enforceZeroTrustStorage),
//     generating the Kotlin data class + JSON export.
// (2) Haven Launcher backup inspector for haven-launcher-backup.json
//     (schemaVersion 1): settings explorer by category, nested-JSON
//     drawer_usage_counts decoder, workspace grid preview, derive-notes,
//     import/export. The attached backup is the seeded sample.
// Offline, no permissions. Executing/applying configs happens elsewhere.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

// The attached haven-launcher-backup.json (schemaVersion 1), embedded verbatim.
export const SAMPLE_BACKUP = {
  schemaVersion: 1,
  workspace: { items: [], widgets: [], widgetSizes: {}, widgetCells: {}, widgetGridColumns: 4, widgetStacks: [] },
  settings: {
    grid_columns: 4, grid_rows: 6, home_grid_layout_version: 2, workspace_page_count: 1,
    hidden_apps: [], drawer_show_labels: true, drawer_two_line_labels: true,
    drawer_show_categories: false, drawer_show_vault_switcher: false,
    dim_wallpaper: false, wallpaper_scrollable: true, wallpaper_parallax: false,
    darken_extra_home_pages: false, reverse_home_page_order: false, bottom_buttons: false,
    drawer_blur: true, folder_background: true, folder_show_labels: true,
    icon_adaptive_home: true, icon_adaptive_drawer: true, icon_double_tap_badges: false,
    dock_visible: true, home_page_indicator: true, auto_add_new_apps: false,
    home_show_labels: false, search_show_hidden_apps: false, search_contacts: false,
    search_media: false, search_calendar: false, search_shortcuts: true,
    search_web_suggestions: true, search_play_store: true,
    clock_visible: false, clock_show_time: true, clock_show_date: true, clock_show_weather: true,
    clock_background: false, battery_visible: false, battery_show_label: false, battery_background: true,
    drawer_sort_order: 'name', drawer_user_order: '[]',
    drawer_usage_counts: '{"com.activitymanager\\/com.sdex.activityrunner.MainActivity":1,"com.amaze.filemanager\\/com.amaze.filemanager.ui.activities.MainActivity":1,"net.xzos.upgradeall\\/net.xzos.upgradeall.ui.home.MainActivity":1,"org.netdex.androidusbscript\\/org.netdex.androidusbscript.MainActivity":1,"ru.sxbuIDfx.pFSOyagrF\\/ru.sxbuIDfx.pFSOyagrF.MainActivity1":1,"com.networkscanner.app\\/com.networkscanner.app.ui.MainActivity":1}',
    home_animation: 'slide', font_family: 'poppins', folder_preview_style: 'contained',
    icon_shape_home: 'circle', icon_shape_drawer: 'circle', icon_pack_home: 'default', icon_pack_drawer: 'default',
    theme_mode: 'system', theme_accent: 'wallpaper',
    gesture_double_tap: 'none', gesture_double_tap_package: '', gesture_double_tap_class: '',
    gesture_double_tap_label: '', gesture_double_tap_shortcut_id: '', gesture_double_tap_url: '',
    search_provider: 'google', battery_alignment: 'start',
    home_column_spacing: 8, drawer_columns: 4, drawer_icon_size: 68, drawer_row_spacing: -1,
    folder_preview_icon_size: 26, home_icon_size: 68,
    search_start_contacts_count: 2, search_start_apps_count: 4,
    clock_text_size: 66, clock_text_color: -1, clock_vertical_offset: 0,
  },
};
export const SAMPLE_PINS = {
  host: 'api.example.com',
  primary: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=',
  backup: 'ICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8=',
};

// --------------------------------------------------------------- base64 codec
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function bytesToB64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return out;
}
export function b64ToBytes(text) {
  const s = String(text ?? '').replace(/\s+/g, '');
  if (!s || !/^[A-Za-z0-9+/]*={0,2}$/.test(s) || s.length % 4 !== 0) return null;
  const bytes = [];
  for (let i = 0; i < s.length; i += 4) {
    const q = [B64.indexOf(s[i]), B64.indexOf(s[i + 1]), s[i + 2] === '=' ? 0 : B64.indexOf(s[i + 2]), s[i + 3] === '=' ? 0 : B64.indexOf(s[i + 3])];
    if (q.some(v => v < 0)) return null;
    bytes.push(((q[0] << 2) | (q[1] >> 4)) & 255);
    if (s[i + 2] !== '=') bytes.push((((q[1] & 15) << 4) | (q[2] >> 2)) & 255);
    if (s[i + 3] !== '=') bytes.push((((q[2] & 3) << 6) | q[3]) & 255);
  }
  return new Uint8Array(bytes);
}
export function hexToBytes(hex) {
  const s = String(hex ?? '').trim();
  if (!/^[0-9a-fA-F]*$/.test(s) || s.length % 2 !== 0) return null;
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
/** Validate/normalize an SPKI SHA-256 pin (base64 of 32 bytes, or 64-char hex). */
export function validateSpkiPin(input) {
  const raw = String(input ?? '').replace(/\s+/g, '');
  if (!raw) return { ok: false, empty: true, error: 'Pin is empty.' };
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    const bytes = hexToBytes(raw);
    return { ok: true, normalized: bytesToB64(bytes), source: 'hex', byteLength: 32 };
  }
  const bytes = b64ToBytes(raw);
  if (!bytes) return { ok: false, error: 'Not valid base64 (or hex). Expected base64 SHA-256 (44 chars) or 64-char hex.' };
  if (bytes.length !== 32) return { ok: false, error: `Decoded to ${bytes.length} byte(s); an SPKI SHA-256 pin must be exactly 32 bytes.` };
  return { ok: true, normalized: bytesToB64(bytes), source: 'base64', byteLength: 32 };
}
function escKotlin(s) {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, "${'$'}");
}
export function generateKotlin(policy) {
  const p = policy || {};
  const prim = validateSpkiPin(p.primary);
  const back = validateSpkiPin(p.backup);
  const primary = prim.ok ? prim.normalized : String(p.primary || '').trim();
  const backup = back.ok ? back.normalized : String(p.backup || '').trim();
  return [
    'package com.portal.security',
    '',
    'data class PinningPolicy(',
    `    val host: String = "${escKotlin(p.host || '')}",`,
    `    val primarySpkiSha256: String = "${escKotlin(primary)}",`,
    `    val backupSpkiSha256: String = "${escKotlin(backup)}",`,
    `    val enforceZeroTrustStorage: Boolean = ${p.zeroTrust === false ? 'false' : 'true'}`,
    ')',
    '',
  ].join('\n');
}
export function validatePolicy(policy) {
  const p = policy || {};
  const issues = [];
  const warnings = [];
  const host = String(p.host || '').trim();
  if (!host) issues.push('Host is required.');
  else if (/:\/\//.test(host)) issues.push('Host should be a bare hostname — drop the scheme (https://).');
  else if (/\s/.test(host)) issues.push('Host must not contain spaces.');
  const prim = validateSpkiPin(p.primary);
  if (prim.empty) issues.push('Primary SPKI pin is required.');
  else if (!prim.ok) issues.push('Primary pin: ' + prim.error);
  const back = validateSpkiPin(p.backup);
  if (back.empty) warnings.push('No backup pin — certificate rotation would brick the connection. Add one.');
  else if (!back.ok) issues.push('Backup pin: ' + back.error);
  if (prim.ok && back.ok && prim.normalized === back.normalized) warnings.push('Primary and backup pins are identical — rotation safety net defeats itself.');
  if (p.zeroTrust === false) warnings.push('enforceZeroTrustStorage is off — the skeleton defaults it true.');
  return { issues, warnings, primary: prim, backup: back };
}

// --------------------------------------------------------------- launcher backup
export function categorizeSetting(key) {
  const k = String(key || '');
  if (k.startsWith('gesture_')) return 'Gestures';
  if (k.startsWith('search_')) return 'Search';
  if (k.startsWith('clock_') || k.startsWith('battery_') || k.startsWith('home_') ||
      k.startsWith('wallpaper_') || k === 'dock_visible' || k === 'dim_wallpaper' ||
      k === 'darken_extra_home_pages' || k === 'reverse_home_page_order' || k === 'bottom_buttons') return 'Home & Clock';
  if (k.startsWith('icon_') || k.startsWith('font_') || k.startsWith('theme_') || k.startsWith('folder_')) return 'Icons & Theme';
  if (k.startsWith('grid_') || k.startsWith('drawer_') || k.startsWith('workspace_') ||
      k === 'hidden_apps' || k === 'auto_add_new_apps') return 'Grid & Drawer';
  return 'Other';
}
export function decodeUsageCounts(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch (e) { return []; }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.entries(obj)
    .map(([component, count]) => {
      const slash = String(component).indexOf('/');
      return {
        component,
        packageName: slash > 0 ? String(component).slice(0, slash) : String(component),
        activity: slash > 0 ? String(component).slice(slash + 1) : '',
        count: Math.trunc(Number(count) || 0),
      };
    })
    .sort((a, b) => b.count - a.count || a.component.localeCompare(b.component));
}
export function summarizeBackup(backup) {
  const b = backup || {};
  const ws = b.workspace || {};
  const s = b.settings || {};
  return {
    schemaVersion: b.schemaVersion ?? null,
    settingsCount: Object.keys(s).length,
    items: Array.isArray(ws.items) ? ws.items.length : 0,
    widgets: Array.isArray(ws.widgets) ? ws.widgets.length : 0,
    gridColumns: s.grid_columns ?? ws.widgetGridColumns ?? null,
    gridRows: s.grid_rows ?? null,
    hiddenCount: Array.isArray(s.hidden_apps) ? s.hidden_apps.length : 0,
    pages: s.workspace_page_count ?? null,
    usageEntries: decodeUsageCounts(s.drawer_usage_counts).length,
  };
}
export function deriveNotes(backup) {
  const s = (backup && backup.settings) || {};
  const ws = (backup && backup.workspace) || {};
  const notes = [];
  if (Array.isArray(ws.items) && ws.items.length === 0) notes.push('Workspace is empty (0 home items/widgets) — this backup restores settings only.');
  if (s.clock_visible === false && (s.clock_show_time || s.clock_show_date)) notes.push('Clock hidden (clock_visible=false) while show_time/show_date are on — they only matter if you re-enable it.');
  if (s.battery_visible === false) notes.push('Battery indicator hidden on the home screen.');
  if (s.search_contacts === false && s.search_media === false && s.search_calendar === false && (s.search_shortcuts || s.search_web_suggestions || s.search_play_store)) {
    notes.push('Search skips contacts/media/calendar; shortcuts, web suggestions and Play Store are on.');
  }
  if (s.gesture_double_tap === 'none' || !s.gesture_double_tap) notes.push('Double-tap gesture is disabled (none).');
  if (Array.isArray(s.hidden_apps) && s.hidden_apps.length === 0) notes.push('No hidden apps — everything shows in the drawer.');
  if (s.drawer_show_categories === false) notes.push(`Drawer categories off; sort order is "${s.drawer_sort_order || '?'}" with ${s.drawer_columns ?? '?'} columns.`);
  if (s.search_show_hidden_apps === false) notes.push('Hidden apps stay out of search results too.');
  return notes;
}
export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(String(text ?? '')); }
  catch (e) { return { ok: false, errors: ['Not valid JSON: ' + e.message] }; }
  const errors = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) errors.push('Top level must be a JSON object.');
  else {
    if (obj.settings === undefined) errors.push('Missing "settings" object.');
    if (obj.workspace === undefined) errors.push('Missing "workspace" object.');
    if (obj.settings !== undefined && (typeof obj.settings !== 'object' || Array.isArray(obj.settings))) errors.push('"settings" must be an object.');
    if (obj.workspace !== undefined && (typeof obj.workspace !== 'object' || Array.isArray(obj.workspace))) errors.push('"workspace" must be an object.');
  }
  if (errors.length) return { ok: false, errors };
  const warnings = [];
  if (obj.schemaVersion !== 1) warnings.push('schemaVersion is ' + JSON.stringify(obj.schemaVersion) + ' (sample is 1) — restore compatibility depends on your Haven version.');
  return { ok: true, backup: obj, warnings };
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
function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'ag-badge-neutral');
  b.textContent = text;
  return b;
}
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function fmtVal(v) {
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (v === null || v === undefined) return '(null)';
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 90 ? s.slice(0, 90) + '…' : s;
}

function init() {
  let policies = storage.get('polPinPolicies', []) || [];
  let currentBackup = storage.get('launcherBackup', null) || clone(SAMPLE_BACKUP);
  let currentTab = 'pinning';

  // ---------------------------------------------------------- pinning tab
  const $ = {
    host: el('pinHost'), primary: el('pinPrimary'), backup: el('pinBackup'), zero: el('pinZeroTrust'),
    issues: el('pinIssues'), kotlin: el('kotlinOut'), msg: el('pinMsg'),
  };
  function readPolicy() {
    return { host: $.host.value.trim(), primary: $.primary.value.trim(), backup: $.backup.value.trim(), zeroTrust: $.zero.checked };
  }
  function refreshPinning() {
    const p = readPolicy();
    const v = validatePolicy(p);
    $.kotlin.textContent = generateKotlin(p);
    const lines = [];
    if (v.issues.length) lines.push('✗ ' + v.issues.join('\n✗ '));
    if (v.warnings.length) lines.push('⚠ ' + v.warnings.join('\n⚠ '));
    if (!lines.length) lines.push('✓ Policy valid — primary' + (v.primary.ok ? ` (${v.primary.source})` : '') + (v.backup.ok ? ` · backup (${v.backup.source})` : '') + '.');
    $.issues.textContent = lines.join('\n');
    return { p, v };
  }
  function renderPolicies() {
    const wrap = el('policyList');
    wrap.innerHTML = '';
    for (const pol of policies) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined policy-card';
      const title = document.createElement('div'); title.className = 'ag-card-title'; title.textContent = pol.host || '(no host)';
      const meta = document.createElement('div'); meta.className = 'policy-meta';
      meta.append(badge(pol.zeroTrust ? 'zero-trust storage ON' : 'zero-trust OFF', pol.zeroTrust ? 'ag-badge-primary' : 'ag-badge-neutral'));
      if (pol.backup) meta.appendChild(badge('backup pin ✓'));
      const pre = document.createElement('pre'); pre.className = 'check-out';
      pre.textContent = `primary: ${pol.primary}\nbackup:  ${pol.backup || '(none)'}`;
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const load = document.createElement('button');
      load.type = 'button'; load.className = 'ag-btn ag-btn-tonal'; load.textContent = 'Load into builder';
      load.addEventListener('click', () => {
        $.host.value = pol.host || ''; $.primary.value = pol.primary || ''; $.backup.value = pol.backup || '';
        $.zero.checked = !!pol.zeroTrust;
        refreshPinning();
        window.scrollTo({ top: 0 });
      });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger'; del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        const okDel = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Delete this saved policy?', message: pol.host || '(no host)', ok: 'Delete', destructive: true })
          : confirm('Delete policy for ' + (pol.host || '(no host)') + '?');
        if (!okDel) return;
        policies = policies.filter(x => x.id !== pol.id);
        storage.set('polPinPolicies', policies);
        renderPolicies(); toast('Policy deleted');
      });
      actions.append(load, del);
      card.append(title, meta, pre, actions);
      wrap.appendChild(card);
    }
    el('policyEmpty').hidden = policies.length > 0;
  }
  for (const inp of [$.host, $.primary, $.backup, $.zero]) {
    inp.addEventListener('input', refreshPinning);
    inp.addEventListener('change', refreshPinning);
  }
  el('pinSampleBtn').addEventListener('click', () => {
    $.host.value = SAMPLE_PINS.host; $.primary.value = SAMPLE_PINS.primary; $.backup.value = SAMPLE_PINS.backup; $.zero.checked = true;
    refreshPinning();
    $.msg.textContent = 'Sample pins loaded (fictional bytes 0–31 / 32–63 — replace with your real SPKI hashes).';
    $.msg.classList.add('ok');
  });
  el('pinSaveBtn').addEventListener('click', () => {
    const { p, v } = refreshPinning();
    if (v.issues.length) { $.msg.textContent = 'Fix the ✗ issues first: ' + v.issues[0]; $.msg.classList.remove('ok'); return; }
    policies.unshift({
      id: uid('pol'), host: p.host,
      primary: v.primary.ok ? v.primary.normalized : p.primary,
      backup: v.backup && v.backup.ok ? v.backup.normalized : p.backup,
      zeroTrust: p.zeroTrust, created_at: new Date().toISOString(),
    });
    storage.set('polPinPolicies', policies);
    renderPolicies();
    $.msg.textContent = 'Policy saved on this phone.';
    $.msg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Policy saved');
  });
  el('copyKotlinBtn').addEventListener('click', () => copyText($.kotlin.textContent, 'Kotlin copied'));
  el('copyPolicyJsonBtn').addEventListener('click', () => {
    const { p, v } = refreshPinning();
    copyText(JSON.stringify({
      host: p.host,
      primarySpkiSha256: v.primary.ok ? v.primary.normalized : p.primary,
      backupSpkiSha256: v.backup && v.backup.ok ? v.backup.normalized : p.backup,
      enforceZeroTrustStorage: p.zeroTrust,
    }, null, 2) + '\n', 'Policy JSON copied');
  });

  // ---------------------------------------------------------- launcher tab
  function renderLauncher() {
    const s = summarizeBackup(currentBackup);
    const settings = currentBackup.settings || {};
    el('lkSettings').textContent = s.settingsCount;
    el('lkGrid').textContent = `${s.gridColumns ?? '?'}×${s.gridRows ?? '?'}`;
    el('lkItems').textContent = s.items + (s.widgets ? ` +${s.widgets}w` : '');
    el('lkHidden').textContent = s.hiddenCount;
    el('lkSummary').textContent =
      `schemaVersion = ${s.schemaVersion}\ngrid = ${s.gridColumns} cols × ${s.gridRows} rows · pages ${s.pages}\n` +
      `theme = ${settings.theme_mode || '?'} / accent ${settings.theme_accent || '?'}\n` +
      `font = ${settings.font_family || '?'} · icons ${settings.icon_shape_home || '?'}/${settings.icon_shape_drawer || '?'}\n` +
      `drawer = sort ${settings.drawer_sort_order || '?'} · ${settings.drawer_columns ?? '?'} cols · icons ${settings.drawer_icon_size ?? '?'}\n` +
      `search = ${settings.search_provider || '?'} · usage entries ${s.usageEntries}`;
    const nw = el('lkNotes');
    nw.innerHTML = '';
    for (const n of deriveNotes(currentBackup)) {
      const row = document.createElement('div'); row.className = 'note-row';
      const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = '• ' + n;
      row.appendChild(txt);
      nw.appendChild(row);
    }
    // grid preview
    const cols = Math.max(1, Math.min(8, Math.trunc(Number(s.gridColumns) || 4)));
    const rows = Math.max(1, Math.min(10, Math.trunc(Number(s.gridRows) || 6)));
    const grid = el('gridPreview');
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    grid.innerHTML = '';
    const items = Array.isArray(currentBackup.workspace?.items) ? currentBackup.workspace.items : [];
    for (let i = 0; i < cols * rows; i++) {
      const cell = document.createElement('div');
      const item = items[i];
      if (item) {
        cell.className = 'home-cell filled';
        cell.textContent = String(item.title || item.label || item.appName || '•').slice(0, 2);
      } else {
        cell.className = 'home-cell';
        cell.textContent = '·';
      }
      grid.appendChild(cell);
    }
    el('gridNote').textContent = items.length
      ? `${items.length} home item(s) mapped onto the first cells (preview only).`
      : `Empty workspace in this backup — ${cols}×${rows} grid, nothing placed yet.`;
    // usage counts
    const usage = decodeUsageCounts(settings.drawer_usage_counts);
    const uw = el('usageList');
    uw.innerHTML = '';
    for (const u of usage) {
      const row = document.createElement('div'); row.className = 'usage-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = u.packageName;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = u.activity || u.component;
      txt.append(strong, sub);
      row.append(txt, badge('×' + u.count, 'ag-badge-primary'));
      uw.appendChild(row);
    }
    el('usageEmpty').hidden = usage.length > 0;
    renderSettingsList();
  }

  function renderSettingsList() {
    const q = el('lkSearch').value.trim().toLowerCase();
    const cat = el('lkCat').value;
    const settings = currentBackup.settings || {};
    const wrap = el('lkList');
    wrap.innerHTML = '';
    let shown = 0;
    for (const key of Object.keys(settings).sort()) {
      if (cat && categorizeSetting(key) !== cat) continue;
      if (q && !key.toLowerCase().includes(q)) continue;
      shown++;
      const v = settings[key];
      const row = document.createElement('div'); row.className = 'set-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const k = document.createElement('b'); k.textContent = key;
      const sub = document.createElement('span'); sub.className = 'sub';
      if (typeof v === 'boolean') {
        sub.textContent = fmtVal(v);
        sub.classList.add(v ? 'val-on' : 'val-off');
      } else sub.textContent = fmtVal(v);
      txt.append(k, sub);
      row.append(txt, badge(categorizeSetting(key)));
      wrap.appendChild(row);
    }
    el('lkEmpty').hidden = shown > 0;
  }
  el('lkSearch').addEventListener('input', renderSettingsList);
  el('lkCat').addEventListener('change', renderSettingsList);

  el('lkImportBtn').addEventListener('click', () => {
    const msg = el('lkMsg');
    const r = parseBackup(el('lkImport').value);
    if (!r.ok) { msg.textContent = r.errors.join(' '); msg.classList.remove('ok'); return; }
    currentBackup = r.backup;
    storage.set('launcherBackup', currentBackup);
    renderLauncher();
    msg.textContent = 'Backup imported and inspected.' + (r.warnings.length ? ' ⚠ ' + r.warnings.join(' ') : '');
    msg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Backup imported');
  });
  el('lkExportBtn').addEventListener('click', () => copyText(JSON.stringify(currentBackup, null, 2) + '\n', 'Backup JSON copied'));
  el('lkResetBtn').addEventListener('click', () => {
    currentBackup = clone(SAMPLE_BACKUP);
    storage.set('launcherBackup', currentBackup);
    el('lkImport').value = '';
    renderLauncher();
    el('lkMsg').textContent = 'Back to the attached sample backup.';
    el('lkMsg').classList.add('ok');
    toast('Sample restored');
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
      if (currentTab !== 'pinning') { showTab('pinning'); return true; }
      return false;
    });
  }

  globalThis.__mobilePolicyDeck = {
    validateSpkiPin, validatePolicy, generateKotlin, bytesToB64, b64ToBytes, hexToBytes,
    categorizeSetting, decodeUsageCounts, summarizeBackup, deriveNotes, parseBackup, SAMPLE_BACKUP,
    state: () => ({ policies: policies.length, settings: Object.keys(currentBackup.settings || {}).length }),
    storedPolicies: () => policies,
    currentBackup: () => currentBackup,
  };

  renderPolicies();
  refreshPinning();
  renderLauncher();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
