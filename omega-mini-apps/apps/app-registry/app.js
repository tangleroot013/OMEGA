// App Registry — manual registry of apps you care about, with bulk import
// by package id and Markdown/CSV/HTML/JSON export (Play + F-Droid links).
// Inspired by App List (net.stargw.applist) and AppListBackup. A WebView app
// cannot enumerate installed Android apps, so entries are added manually.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const CATEGORIES = ['App', 'Game', 'Tool', 'Media', 'Productivity', 'System', 'Finance', 'Health', 'Other'];
export const SOURCES = ['unknown', 'play', 'fdroid', 'github', 'sideloaded', 'system'];
const PKG_RE = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$/;

export function validatePackageId(pkg) {
  return PKG_RE.test(String(pkg || '').trim());
}
export function storeLinks(pkg) {
  const p = String(pkg || '').trim();
  return {
    play: 'https://play.google.com/store/apps/details?id=' + p,
    fdroid: 'https://f-droid.org/packages/' + p,
  };
}
export function primaryLink(entry) {
  const links = storeLinks(entry.packageId);
  if (entry.source === 'play') return links.play;
  if (entry.source === 'fdroid') return links.fdroid;
  return null;
}
export function prettifyPkgName(pkg) {
  const seg = String(pkg || '').split('.').pop() || 'app';
  return seg.replace(/[_-]+/g, ' ').split(' ').filter(Boolean)
    .map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ') || 'App';
}
export function parseImportText(text) {
  const valid = [];
  const invalid = [];
  String(text || '').split(/\r?\n/).forEach(function (raw, idx) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    let name = '', pkg = line;
    if (line.includes('=')) {
      const i = line.indexOf('=');
      name = line.slice(0, i).trim();
      pkg = line.slice(i + 1).trim();
    } else if (line.includes(',')) {
      const i = line.indexOf(',');
      name = line.slice(0, i).trim();
      pkg = line.slice(i + 1).trim();
    }
    pkg = pkg.split(/\s+/)[0];
    if (validatePackageId(pkg)) valid.push({ name, pkg, line: idx + 1 });
    else invalid.push({ line: idx + 1, text: line });
  });
  return { valid, invalid };
}
export function dedupeImport(parsed, existingPkgs) {
  const seen = new Set((existingPkgs || []).map(function (p) { return String(p).toLowerCase(); }));
  const added = [];
  let skipped = 0;
  for (const item of parsed) {
    const key = item.pkg.toLowerCase();
    if (seen.has(key)) { skipped++; continue; }
    seen.add(key);
    added.push({ name: item.name || prettifyPkgName(item.pkg), pkg: item.pkg });
  }
  return { added, skipped };
}
export function filterEntries(entries, opts) {
  const o = opts || {};
  const q = String(o.q || '').trim().toLowerCase();
  return (entries || []).filter(function (e) {
    if (o.category && o.category !== 'all' && e.category !== o.category) return false;
    if (o.favOnly && !e.favorite) return false;
    if (!q) return true;
    return (e.name + ' ' + e.packageId + ' ' + (e.version || '') + ' ' + (e.notes || '') + ' ' + e.category).toLowerCase().includes(q);
  });
}
export function sortEntries(entries, mode) {
  const arr = (entries || []).slice();
  if (mode === 'recent') arr.sort(function (a, b) { return b.createdAt - a.createdAt; });
  else if (mode === 'package') arr.sort(function (a, b) { return a.packageId.localeCompare(b.packageId); });
  else arr.sort(function (a, b) { return a.name.localeCompare(b.name); });
  return arr;
}
function escHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function exportMarkdown(entriesIn) {
  const entries = sortEntries(entriesIn || [], 'name');
  const lines = ['# App Registry export', '', entries.length + ' apps · exported ' + new Date().toISOString(), ''];
  for (const e of entries) {
    const primary = primaryLink(e);
    const head = primary ? '- [' + e.name + '](' + primary + ') (`' + e.packageId + '`)' : '- **' + e.name + '** (`' + e.packageId + '`)';
    const bits = [];
    if (e.version) bits.push('v' + e.version);
    bits.push(e.category, e.source);
    if (e.favorite) bits.push('★ favorite');
    lines.push(head + ' — ' + bits.join(' · '));
    const links = storeLinks(e.packageId);
    lines.push('  [Play](' + links.play + ') · [F-Droid](' + links.fdroid + ')');
    if (e.notes) lines.push('  ' + e.notes);
  }
  return lines.join('\n') + '\n';
}
export function exportCsv(entriesIn) {
  const entries = sortEntries(entriesIn || [], 'name');
  const rows = [['name', 'package', 'version', 'category', 'source', 'favorite', 'notes', 'play_url', 'fdroid_url']];
  for (const e of entries) {
    const links = storeLinks(e.packageId);
    rows.push([e.name, e.packageId, e.version || '', e.category, e.source, e.favorite ? 'true' : 'false', e.notes || '', links.play, links.fdroid]);
  }
  return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\n') + '\n';
}
export function exportHtml(entriesIn) {
  const entries = sortEntries(entriesIn || [], 'name');
  const items = entries.map(function (e) {
    const links = storeLinks(e.packageId);
    const primary = primaryLink(e) || links.play;
    return '  <li><a href="' + escHtml(primary) + '">' + escHtml(e.name) + '</a> (' + escHtml(e.packageId) + ')' +
      (e.version ? ' v' + escHtml(e.version) : '') + ' — ' + escHtml(e.category) +
      ' · <a href="' + escHtml(links.play) + '">Play</a> · <a href="' + escHtml(links.fdroid) + '">F-Droid</a>' +
      (e.notes ? '<br>' + escHtml(e.notes) : '') + '</li>';
  });
  return '<!doctype html>\n<html><head><meta charset="utf-8"><title>App Registry export</title></head><body>\n<h1>App Registry export</h1>\n<p>' + entries.length + ' apps</p>\n<ul>\n' + items.join('\n') + '\n</ul>\n</body></html>\n';
}
export function exportJson(entriesIn) {
  return JSON.stringify({ exportedAt: new Date().toISOString(), apps: sortEntries(entriesIn || [], 'name') }, null, 2) + '\n';
}
export function seedRegistry(now) {
  const t = now || Date.now();
  const seed = [
    { id: 'seed-blockdrop', name: 'Block Drop', packageId: 'com.blockdrop.game', version: '1.0.82', category: 'Game', source: 'sideloaded', favorite: true, notes: 'Attached APK Block.Drop.ver.1.0.82.build.792; mini clone built as Block Drop.' },
    { id: 'seed-findmyip', name: 'Find My IP', packageId: 'com.maksimowiczm.findmyip', version: '6.0.0', category: 'Tool', source: 'sideloaded', favorite: false, notes: 'Attached APK v6.0.0 build 100; mini clone fetches ipify only (no geo).' },
    { id: 'seed-anyapk', name: 'AnyAPK', packageId: 'com.anyapk.installer', version: '0.0.16', category: 'Tool', source: 'github', favorite: false, notes: 'sam1am/anyapk APK/XAPK installer; AnyAPK Picker tracks its GitHub releases.' },
    { id: 'seed-batterywatch', name: 'Battery Watch', packageId: 'pl.foxsoftware.batterywatch', version: '1.3.2', category: 'Tool', source: 'sideloaded', favorite: false, notes: 'Shizuku deep battery stats; mini clone does level/session sampling only.' },
    { id: 'seed-applist', name: 'App List', packageId: 'net.stargw.applist', version: '17', category: 'Tool', source: 'unknown', favorite: false, notes: 'Original installed-apps list utility that inspired this registry.' },
    { id: 'seed-keystone', name: 'Keystone Health', packageId: 'com.keystone.health', version: '', category: 'Health', source: 'sideloaded', favorite: true, notes: 'Keystone forensic-audit Android app (F-Droid metadata in repo); dispute packets via Packet Builder.' },
  ];
  return seed.map(function (e, i) { return { ...e, createdAt: t + i, updatedAt: t + i }; });
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG && AG.ui && AG.ui.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what) {
  try {
    if (AG && AG.device && AG.device.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('no clipboard');
    toast(what || 'Copied');
  } catch (e) { toast('Copy failed — long-press to select and copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function init() {
  let entries = storage.get('registry.entries', null);
  if (!Array.isArray(entries)) {
    entries = seedRegistry();
    storage.set('registry.entries', entries);
  }
  let editingId = null;
  let currentTab = 'registry';
  let exportFmt = 'md';

  function save() { storage.set('registry.entries', entries); }
  function msg(id, text, isErr) {
    const m = el(id);
    m.textContent = text;
    m.classList.toggle('err', !!isErr);
    m.classList.toggle('ok', !isErr);
  }
  function populateCats() {
    const sel = el('catFilter');
    const cur = sel.value;
    sel.innerHTML = '';
    const all = elem('option', null, 'All categories');
    all.value = 'all';
    sel.appendChild(all);
    for (const c of CATEGORIES) {
      const o = elem('option', null, c);
      o.value = c;
      sel.appendChild(o);
    }
    sel.value = cur || 'all';
  }

  function entryCard(e) {
    const card = elem('div', 'ag-card ag-card-outlined entry-card');
    const head = elem('div', 'entry-head');
    const title = elem('span', 'entry-title', e.name);
    const fav = elem('button', 'ag-btn ag-btn-tonal icon-btn' + (e.favorite ? ' fav-star' : ''), e.favorite ? '★' : '☆');
    fav.type = 'button';
    fav.setAttribute('aria-label', (e.favorite ? 'Unfavorite ' : 'Favorite ') + e.name);
    fav.addEventListener('click', function () {
      const x = entries.find(function (y) { return y.id === e.id; });
      if (x) { x.favorite = !x.favorite; x.updatedAt = Date.now(); save(); renderAll(); }
    });
    head.append(title, fav);
    const pkg = elem('div', 'entry-pkg ag-selectable', e.packageId);
    const meta = elem('div', 'entry-meta');
    const bits = [e.category, e.source];
    if (e.version) bits.push('v' + e.version);
    for (const t of bits) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', t));
    card.append(head, pkg, meta);
    if (e.notes) card.appendChild(elem('p', 'ag-body-s entry-notes', e.notes));
    const links = storeLinks(e.packageId);
    const actions = elem('div', 'entry-actions');
    const play = elem('a', 'ag-btn ag-btn-tonal', 'Play ↗');
    play.href = links.play; play.target = '_blank'; play.rel = 'noopener';
    const fdroid = elem('a', 'ag-btn ag-btn-tonal', 'F-Droid ↗');
    fdroid.href = links.fdroid; fdroid.target = '_blank'; fdroid.rel = 'noopener';
    const copyPkg = elem('button', 'ag-btn ag-btn-tonal', 'Copy id');
    copyPkg.type = 'button';
    copyPkg.addEventListener('click', function () { copyText(e.packageId, 'Package id copied'); });
    const edit = elem('button', 'ag-btn ag-btn-tonal', 'Edit');
    edit.type = 'button';
    edit.addEventListener('click', function () { startEdit(e.id); });
    const del = elem('button', 'ag-btn ag-btn-danger icon-btn', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete ' + e.name);
    del.addEventListener('click', async function () {
      const ok = AG && AG.ui && AG.ui.confirm
        ? await AG.ui.confirm({ title: 'Remove this app?', message: e.name + ' (' + e.packageId + ')', ok: 'Remove', destructive: true })
        : confirm('Remove this app?');
      if (!ok) return;
      entries = entries.filter(function (x) { return x.id !== e.id; });
      if (editingId === e.id) clearForm();
      save(); renderAll(); toast('Removed');
    });
    actions.append(play, fdroid, copyPkg, edit);
    const spacer = elem('span', 'grow');
    actions.append(spacer, del);
    card.appendChild(actions);
    return card;
  }

  function renderRegistry() {
    const visible = sortEntries(filterEntries(entries, {
      q: el('searchInput').value,
      category: el('catFilter').value || 'all',
      favOnly: el('favOnly').checked,
    }), el('sortSel').value);
    const wrap = el('entryList');
    wrap.innerHTML = '';
    el('entryEmpty').hidden = visible.length > 0;
    for (const e of visible) wrap.appendChild(entryCard(e));
    const favs = entries.filter(function (x) { return x.favorite; }).length;
    el('regStats').textContent = entries.length + ' apps · ' + favs + ' favorites · showing ' + visible.length;
  }
  function renderExport() {
    const text = exportFmt === 'csv' ? exportCsv(entries)
      : exportFmt === 'html' ? exportHtml(entries)
      : exportFmt === 'json' ? exportJson(entries)
      : exportMarkdown(entries);
    el('exportOut').textContent = text;
    el('exportStats').textContent = entries.length + ' apps · format ' + exportFmt.toUpperCase() + ' · ' + text.length + ' chars';
    return text;
  }
  function renderAll() { renderRegistry(); renderExport(); }
  el('searchInput').addEventListener('input', renderRegistry);
  el('catFilter').addEventListener('change', renderRegistry);
  el('sortSel').addEventListener('change', renderRegistry);
  el('favOnly').addEventListener('change', renderRegistry);

  // add/edit form
  const F = { name: el('eName'), pkg: el('ePkg'), version: el('eVersion'), category: el('eCategory'), source: el('eSource'), fav: el('eFav'), notes: el('eNotes') };
  function clearForm() {
    F.name.value = ''; F.pkg.value = ''; F.version.value = ''; F.notes.value = '';
    F.category.value = 'App'; F.source.value = 'unknown'; F.fav.checked = false;
    editingId = null;
    el('formTitle').textContent = 'Add an app';
    el('saveEntryBtn').textContent = 'Save app';
    el('cancelEditBtn').hidden = true;
    msg('formMsg', '', false);
  }
  function startEdit(id) {
    const e = entries.find(function (x) { return x.id === id; });
    if (!e) return;
    editingId = id;
    F.name.value = e.name; F.pkg.value = e.packageId; F.version.value = e.version || '';
    F.category.value = e.category; F.source.value = e.source; F.fav.checked = !!e.favorite; F.notes.value = e.notes || '';
    el('formTitle').textContent = 'Edit “' + e.name + '”';
    el('saveEntryBtn').textContent = 'Save changes';
    el('cancelEditBtn').hidden = false;
    msg('formMsg', '', false);
    showTab('add');
  }
  el('entryForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    const name = F.name.value.trim();
    const pkg = F.pkg.value.trim();
    if (!name) { msg('formMsg', 'App name is required.', true); F.name.focus(); return; }
    if (!validatePackageId(pkg)) { msg('formMsg', 'Package id must look like com.example.app (letters/digits/underscore segments, at least one dot).', true); F.pkg.focus(); return; }
    const dup = entries.find(function (x) { return x.id !== editingId && x.packageId.toLowerCase() === pkg.toLowerCase(); });
    if (dup) { msg('formMsg', '“' + dup.name + '” already has package ' + pkg + '.', true); return; }
    const now = Date.now();
    if (editingId) {
      const x = entries.find(function (y) { return y.id === editingId; });
      if (x) {
        x.name = name; x.packageId = pkg; x.version = F.version.value.trim();
        x.category = F.category.value; x.source = F.source.value; x.favorite = F.fav.checked;
        x.notes = F.notes.value.trim(); x.updatedAt = now;
      }
      msg('formMsg', 'Saved changes to “' + name + '”.', false);
    } else {
      entries.unshift({
        id: 'app-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        name, packageId: pkg, version: F.version.value.trim(),
        category: F.category.value, source: F.source.value, favorite: F.fav.checked,
        notes: F.notes.value.trim(), createdAt: now, updatedAt: now,
      });
      msg('formMsg', 'Added “' + name + '”.', false);
    }
    save();
    F.name.value = ''; F.pkg.value = ''; F.version.value = ''; F.notes.value = ''; F.fav.checked = false;
    editingId = null;
    el('formTitle').textContent = 'Add an app';
    el('saveEntryBtn').textContent = 'Save app';
    el('cancelEditBtn').hidden = true;
    renderAll();
    toast('Saved');
  });
  el('cancelEditBtn').addEventListener('click', clearForm);

  // import
  el('importBtn').addEventListener('click', function () {
    const parsed = parseImportText(el('importText').value);
    const existing = entries.map(function (e) { return e.packageId; });
    const { added, skipped } = dedupeImport(parsed.valid, existing);
    const now = Date.now();
    const cat = el('importCat').value;
    for (const a of added) {
      entries.unshift({
        id: 'app-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 6) + '-' + a.pkg,
        name: a.name, packageId: a.pkg, version: '', category: cat, source: 'unknown',
        favorite: false, notes: '', createdAt: now, updatedAt: now,
      });
    }
    if (added.length) save();
    msg('importMsg',
      'Imported ' + added.length + ' app(s); skipped ' + skipped + ' duplicate(s)' +
      (parsed.invalid.length ? '; ' + parsed.invalid.length + ' invalid line(s): ' + parsed.invalid.slice(0, 3).map(function (x) { return 'line ' + x.line; }).join(', ') : '') + '.',
      parsed.invalid.length > 0 && added.length === 0);
    if (added.length) { el('importText').value = ''; renderAll(); toast('Imported ' + added.length + ' apps'); }
  });

  // export
  el('tab-export') && document.querySelectorAll('[data-fmt]').forEach(function (b) {
    b.addEventListener('click', function () {
      exportFmt = b.dataset.fmt;
      document.querySelectorAll('[data-fmt]').forEach(function (x) {
        const on = x.dataset.fmt === exportFmt;
        x.classList.toggle('is-selected', on);
        x.setAttribute('aria-pressed', String(on));
      });
      renderExport();
    });
  });
  el('copyExportBtn').addEventListener('click', function () { copyText(renderExport(), 'Export copied'); });
  el('shareExportBtn').addEventListener('click', async function () {
    const text = renderExport();
    if (AG && AG.device && AG.device.share) await AG.device.share({ title: 'App Registry export (' + exportFmt + ')', text });
    else copyText(text, 'Export copied');
  });

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (tab === 'export') renderExport();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'registry') { showTab('registry'); return true; }
      return false;
    });
  }

  globalThis.__registry = {
    state: function () { return { entries: entries.length, editingId, pkgs: entries.map(function (e) { return e.packageId; }) }; },
  };

  populateCats();
  renderAll();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
