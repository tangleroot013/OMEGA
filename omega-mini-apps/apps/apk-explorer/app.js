// APK Explorer — inspector inspired by APK Explorer & Editor 0.36.
// Works on text/metadata fields: package info analysis with dangerous-
// permission flags, a representative APK file explorer, a manifest editor
// with live diff + generated AndroidManifest.xml / edits JSON export, and a
// SHA-256 signer fingerprint normalizer. Binary APK decode/repack/re-sign
// needs a native editor — exports here are for use there. Offline, no permissions.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const DANGEROUS_PERMISSIONS = {
  'android.permission.READ_SMS': 'Read text messages',
  'android.permission.RECEIVE_SMS': 'Receive text messages',
  'android.permission.SEND_SMS': 'Send text messages (paid/premium risk)',
  'android.permission.READ_CONTACTS': 'Read contacts',
  'android.permission.WRITE_CONTACTS': 'Write contacts',
  'android.permission.ACCESS_FINE_LOCATION': 'Precise GPS location',
  'android.permission.ACCESS_COARSE_LOCATION': 'Approximate location',
  'android.permission.ACCESS_BACKGROUND_LOCATION': 'Background location tracking',
  'android.permission.READ_CALL_LOG': 'Read call log',
  'android.permission.READ_PHONE_STATE': 'Phone state / device identifiers',
  'android.permission.CALL_PHONE': 'Place calls',
  'android.permission.CAMERA': 'Camera capture',
  'android.permission.RECORD_AUDIO': 'Microphone recording',
  'android.permission.READ_EXTERNAL_STORAGE': 'Read shared storage (legacy)',
  'android.permission.WRITE_EXTERNAL_STORAGE': 'Write shared storage (legacy)',
  'android.permission.REQUEST_INSTALL_PACKAGES': 'Request installing other APKs',
  'android.permission.DELETE_PACKAGES': 'Uninstall other apps',
  'android.permission.SYSTEM_ALERT_WINDOW': 'Draw over other apps',
  'android.permission.INSTALL_PACKAGES': 'Install packages (privileged)',
  'android.permission.BIND_ACCESSIBILITY_SERVICE': 'Accessibility service (can read screen)',
};
export const SAMPLE_INFO = {
  pkg: 'com.example.sampleapp',
  label: 'Sample App',
  versionName: '1.2.3',
  versionCode: '36',
  minSdk: '26',
  targetSdk: '34',
  permissions: [
    'android.permission.INTERNET',
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.CAMERA',
    'android.permission.ACCESS_FINE_LOCATION',
  ],
};
export const SAMPLE_ACTIVITIES_TEXT = '.MainActivity exported:true\n.DetailActivity exported:false';
export const SAMPLE_TREE = {
  name: 'sample.apk', type: 'dir', children: [
    { name: 'AndroidManifest.xml', type: 'file', size: 8432, note: 'Binary XML (AXML). Decoded fields live in the Info/Editor tabs.' },
    { name: 'classes.dex', type: 'file', size: 2625200 },
    { name: 'classes2.dex', type: 'file', size: 1048576 },
    { name: 'resources.arsc', type: 'file', size: 51200 },
    { name: 'res', type: 'dir', children: [
      { name: 'drawable', type: 'dir', children: [
        { name: 'ic_launcher.xml', type: 'file', size: 2100 },
        { name: 'splash.png', type: 'file', size: 48210 },
      ] },
      { name: 'layout', type: 'dir', children: [
        { name: 'activity_main.xml', type: 'file', size: 3418 },
      ] },
      { name: 'values', type: 'dir', children: [
        { name: 'strings.xml', type: 'file', size: 1904 },
      ] },
    ] },
    { name: 'lib', type: 'dir', children: [
      { name: 'arm64-v8a', type: 'dir', children: [
        { name: 'libsample.so', type: 'file', size: 917504 },
      ] },
    ] },
    { name: 'assets', type: 'dir', children: [
      { name: 'about.txt', type: 'file', size: 640 },
    ] },
    { name: 'META-INF', type: 'dir', children: [
      { name: 'MANIFEST.MF', type: 'file', size: 7214, note: 'v1 (JAR) per-file digests.' },
      { name: 'CERT.SF', type: 'file', size: 3421 },
      { name: 'CERT.RSA', type: 'file', size: 1188, note: 'Signer certificate block (v1). v2/v3 digests live in the APK signing block.' },
    ] },
  ],
};
const PKG_RE = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/;

export function parsePermissionsInput(text) {
  const seen = new Set();
  const out = [];
  for (const part of String(text ?? '').split(/[\n,]+/)) {
    const p = part.trim();
    if (!p || p.startsWith('#') || seen.has(p)) continue;
    seen.add(p);
    out.push(p);
  }
  return out;
}
export function analyzePermissions(permissions) {
  const list = Array.isArray(permissions) ? permissions : parsePermissionsInput(permissions);
  const dangerous = list
    .filter(p => Object.prototype.hasOwnProperty.call(DANGEROUS_PERMISSIONS, p))
    .map(p => ({ perm: p, reason: DANGEROUS_PERMISSIONS[p] }));
  return { permissions: list, count: list.length, dangerous };
}
export function validateApkInfo(info) {
  const issues = [];
  const pkg = String(info?.pkg || '').trim();
  if (pkg && !PKG_RE.test(pkg)) issues.push('Package name looks invalid (expected reverse-domain like com.example.app).');
  const vc = String(info?.versionCode || '').trim();
  if (vc !== '' && !/^\d+$/.test(vc)) issues.push('versionCode must be a non-negative integer.');
  const min = Number(info?.minSdk), tgt = Number(info?.targetSdk);
  if (info?.minSdk !== '' && info?.minSdk != null && (!Number.isFinite(min) || min < 1)) issues.push('minSdk must be a positive integer.');
  if (info?.targetSdk !== '' && info?.targetSdk != null && (!Number.isFinite(tgt) || tgt < 1)) issues.push('targetSdk must be a positive integer.');
  if (Number.isFinite(min) && Number.isFinite(tgt) && min > tgt) issues.push('minSdk is greater than targetSdk.');
  return issues;
}
export function formatBytes(n) {
  const bytes = Math.max(0, Math.trunc(Number(n) || 0));
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}
export function flattenTree(node, prefix, depth, out) {
  const acc = out || [];
  const rootName = prefix === undefined ? '' : prefix;
  const path = rootName ? prefix + '/' + node.name : node.name;
  acc.push({ path, name: node.name, type: node.type, size: node.size || 0, note: node.note || '', depth: depth || 0 });
  for (const ch of node.children || []) flattenTree(ch, path, (depth || 0) + 1, acc);
  return acc;
}
export function searchTree(flat, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [...flat];
  return flat.filter(e => e.path.toLowerCase().includes(q));
}
export function normalizeFingerprint(input) {
  const hex = String(input ?? '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (hex.length !== 64) return { ok: false, hex, error: 'Expected 64 hex characters (SHA-256 = 32 bytes), got ' + hex.length + '.' };
  const grouped = hex.match(/.{2}/g).join(':');
  return { ok: true, hex, grouped };
}
export function parseActivities(text) {
  const out = [];
  for (const line of String(text ?? '').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const parts = t.split(/[\s,]+/);
    const name = parts[0];
    let exported = null;
    for (const p of parts.slice(1)) {
      if (/^exported\s*[:=]\s*true$/i.test(p)) exported = true;
      else if (/^exported\s*[:=]\s*false$/i.test(p)) exported = false;
    }
    out.push({ name, exported });
  }
  return out;
}
function escAttr(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function buildManifestXml(info, activities, permissions) {
  const lines = [];
  lines.push('<?xml version="1.0" encoding="utf-8"?>');
  lines.push('<manifest xmlns:android="http://schemas.android.com/apk/res/android"');
  lines.push('    package="' + escAttr(info?.pkg || '') + '"');
  lines.push('    android:versionCode="' + escAttr(info?.versionCode || '') + '"');
  lines.push('    android:versionName="' + escAttr(info?.versionName || '') + '">');
  lines.push('');
  lines.push('    <uses-sdk');
  lines.push('        android:minSdkVersion="' + escAttr(info?.minSdk || '') + '"');
  lines.push('        android:targetSdkVersion="' + escAttr(info?.targetSdk || '') + '" />');
  lines.push('');
  for (const p of permissions || []) lines.push('    <uses-permission android:name="' + escAttr(p) + '" />');
  if ((permissions || []).length) lines.push('');
  lines.push('    <application');
  lines.push('        android:label="' + escAttr(info?.label || '') + '"');
  lines.push('        android:icon="@mipmap/ic_launcher">');
  for (const a of activities || []) {
    const expAttr = a.exported === null || a.exported === undefined ? '' : ' android:exported="' + a.exported + '"';
    lines.push('        <activity android:name="' + escAttr(a.name) + '"' + expAttr + ' />');
  }
  lines.push('    </application>');
  lines.push('</manifest>');
  return lines.join('\n');
}
export function diffInfo(original, edited) {
  const fields = [
    ['label', 'android:label'],
    ['versionName', 'versionName'],
    ['versionCode', 'versionCode'],
    ['minSdk', 'minSdkVersion'],
    ['targetSdk', 'targetSdkVersion'],
  ];
  const diffs = [];
  for (const [key, label] of fields) {
    const from = String(original?.[key] ?? '');
    const to = String(edited?.[key] ?? '');
    if (from !== to) diffs.push({ field: key, label, from, to });
  }
  return diffs;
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

function init() {
  let original = storage.get('apkInfo', null) || { ...SAMPLE_INFO, permissions: [...SAMPLE_INFO.permissions] };
  let currentTab = 'info';
  const flat = flattenTree(SAMPLE_TREE);

  const $ = {
    pkg: el('pkgInput'), label: el('labelInput'), verName: el('verNameInput'), verCode: el('verCodeInput'),
    minSdk: el('minSdkInput'), targetSdk: el('targetSdkInput'), perms: el('permsInput'),
    infoMsg: el('infoMsg'), infoOut: el('infoOut'), summary: el('summaryOut'),
    edLabel: el('edLabel'), edVerName: el('edVerName'), edVerCode: el('edVerCode'),
    edMinSdk: el('edMinSdk'), edTargetSdk: el('edTargetSdk'), edActivities: el('edActivities'),
    diffList: el('diffList'), xmlOut: el('xmlOut'),
  };

  function readInfoForm() {
    return {
      pkg: $.pkg.value.trim(), label: $.label.value.trim(),
      versionName: $.verName.value.trim(), versionCode: $.verCode.value.trim(),
      minSdk: $.minSdk.value.trim(), targetSdk: $.targetSdk.value.trim(),
      permissions: parsePermissionsInput($.perms.value),
    };
  }
  function fillInfoForm(info) {
    $.pkg.value = info.pkg || ''; $.label.value = info.label || '';
    $.verName.value = info.versionName || ''; $.verCode.value = info.versionCode || '';
    $.minSdk.value = info.minSdk || ''; $.targetSdk.value = info.targetSdk || '';
    $.perms.value = (info.permissions || []).join('\n');
  }
  function fillEditor(info) {
    $.edLabel.value = info.label || ''; $.edVerName.value = info.versionName || '';
    $.edVerCode.value = info.versionCode || ''; $.edMinSdk.value = info.minSdk || '';
    $.edTargetSdk.value = info.targetSdk || '';
  }
  function readEditor() {
    return {
      ...original,
      label: $.edLabel.value.trim(), versionName: $.edVerName.value.trim(),
      versionCode: $.edVerCode.value.trim(), minSdk: $.edMinSdk.value.trim(),
      targetSdk: $.edTargetSdk.value.trim(),
    };
  }

  function renderAnalysis(info) {
    const a = analyzePermissions(info.permissions);
    const issues = validateApkInfo(info);
    $.infoOut.hidden = false;
    $.summary.textContent =
      `package = ${info.pkg || '(empty)'}\n` +
      `label = ${info.label || '(empty)'} · versionName ${info.versionName || '—'} (code ${info.versionCode || '—'})\n` +
      `sdk = min ${info.minSdk || '—'} / target ${info.targetSdk || '—'}\n` +
      `permissions = ${a.count} (${a.dangerous.length} dangerous flagged)` +
      (issues.length ? `\nissues:\n- ${issues.join('\n- ')}` : '\nissues: none');
    const wrap = el('dangerList');
    wrap.innerHTML = '';
    for (const d of a.dangerous) {
      const row = document.createElement('div'); row.className = 'danger-row';
      const badge = document.createElement('span'); badge.className = 'ag-badge sev-HIGH'.replace('sev-HIGH', 'ag-badge');
      badge.style.background = 'var(--ag-error)'; badge.style.color = 'var(--ag-on-error)';
      badge.textContent = 'DANGEROUS';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = d.perm;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = d.reason;
      txt.append(strong, sub);
      row.append(badge, txt);
      wrap.appendChild(row);
    }
    el('dangerEmpty').hidden = a.dangerous.length > 0;
    return a;
  }

  function renderDiffAndXml() {
    const ed = readEditor();
    const diffs = diffInfo(original, ed);
    const wrap = $.diffList;
    wrap.innerHTML = '';
    for (const d of diffs) {
      const row = document.createElement('div'); row.className = 'diff-row';
      const badge = document.createElement('span'); badge.className = 'ag-badge ag-badge-primary'; badge.textContent = d.field;
      const txt = document.createElement('span'); txt.className = 'txt';
      const from = document.createElement('span'); from.className = 'fromto diff-from'; from.textContent = d.from || '(empty)';
      const to = document.createElement('span'); to.className = 'fromto diff-to'; to.textContent = d.to || '(empty)';
      txt.append(document.createTextNode(d.label + ': '), from, document.createTextNode(' → '), to);
      row.append(badge, txt);
      wrap.appendChild(row);
    }
    el('diffEmpty').hidden = diffs.length > 0;
    const activities = parseActivities($.edActivities.value);
    $.xmlOut.textContent = buildManifestXml(ed, activities, original.permissions || []);
    return { ed, diffs, activities };
  }

  function syncBaseline(info, activitiesText) {
    original = { ...info, permissions: [...(info.permissions || [])] };
    fillEditor(original);
    if (activitiesText !== undefined) $.edActivities.value = activitiesText;
    renderDiffAndXml();
  }

  el('analyzeBtn').addEventListener('click', () => {
    const info = readInfoForm();
    const a = renderAnalysis(info);
    syncBaseline(info);
    $.infoMsg.textContent = `Analyzed ${info.pkg || '(no package)'} — ${a.count} permission(s), ${a.dangerous.length} dangerous. Editor baseline updated.`;
    $.infoMsg.classList.add('ok');
    AG?.device?.haptic?.('success');
    el('infoOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  el('loadSampleBtn').addEventListener('click', () => {
    fillInfoForm(SAMPLE_INFO);
    const info = readInfoForm();
    renderAnalysis(info);
    syncBaseline(info, SAMPLE_ACTIVITIES_TEXT);
    $.infoMsg.textContent = 'Loaded the fictional sample (com.example.sampleapp) — note the 2 dangerous permissions.';
    $.infoMsg.classList.add('ok');
    toast('Sample loaded');
  });
  el('saveInfoBtn').addEventListener('click', () => {
    const info = readInfoForm();
    storage.set('apkInfo', info);
    syncBaseline(info);
    $.infoMsg.textContent = 'Saved package info on this phone.';
    $.infoMsg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Info saved');
  });

  el('fpBtn').addEventListener('click', () => {
    const r = normalizeFingerprint(el('fpInput').value);
    el('fpOut').textContent = r.ok
      ? `valid SHA-256 fingerprint:\n${r.grouped}\nhex (${r.hex.length}): ${r.hex}`
      : `✗ ${r.error}\nTip: copy the SHA-256 row from 'keytool -printcert -jarfile app.apk' — colons/spaces are stripped automatically.`;
  });

  // explorer
  function renderTree() {
    const found = searchTree(flat, el('treeSearch').value);
    const wrap = el('treeList');
    wrap.innerHTML = '';
    const totalSize = flat.filter(e => e.type === 'file').reduce((s, e) => s + e.size, 0);
    el('treeStats').textContent = `${flat.length} entries · ${flat.filter(e => e.type === 'file').length} files · ${formatBytes(totalSize)} total (fictional sample.apk)`;
    for (const e of found) {
      const row = document.createElement('div');
      row.className = 'tree-row' + (e.type === 'dir' ? ' is-dir' : '');
      row.style.paddingLeft = (8 + e.depth * 18) + 'px';
      const icon = document.createElement('span'); icon.textContent = e.type === 'dir' ? '📁' : '📄';
      const name = document.createElement('span'); name.className = 'tname'; name.textContent = e.path;
      const size = document.createElement('span'); size.className = 'tsize';
      size.textContent = e.type === 'dir' ? '' : formatBytes(e.size);
      row.append(icon, name, size);
      row.addEventListener('click', () => {
        el('fileDetailCard').hidden = false;
        el('fileDetail').textContent =
          `path = ${e.path}\ntype = ${e.type}` +
          (e.type === 'file' ? `\nsize = ${formatBytes(e.size)} (${e.size} bytes)` : '\nsize = — (directory)') +
          (e.note ? `\nnote = ${e.note}` : '') +
          '\n\nBinary entries show metadata only here — decode/edit them in a native APK editor.';
        el('fileDetailCard').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        AG?.device?.haptic?.('selection');
      });
      wrap.appendChild(row);
    }
    el('treeEmpty').hidden = found.length > 0;
  }
  el('treeSearch').addEventListener('input', renderTree);

  // editor
  for (const inp of [$.edLabel, $.edVerName, $.edVerCode, $.edMinSdk, $.edTargetSdk, $.edActivities]) {
    inp.addEventListener('input', renderDiffAndXml);
    inp.addEventListener('change', renderDiffAndXml);
  }
  el('copyXmlBtn').addEventListener('click', () => copyText($.xmlOut.textContent, 'Manifest XML copied'));
  el('copyEditsBtn').addEventListener('click', () => {
    const { ed, diffs, activities } = renderDiffAndXml();
    copyText(JSON.stringify({ original, edited: ed, diffs, activities, permissions: original.permissions || [] }, null, 2) + '\n', 'Edits JSON copied');
  });
  el('resetEditorBtn').addEventListener('click', () => {
    fillEditor(original);
    renderDiffAndXml();
    el('editorMsg').textContent = 'Editor reset to the original values.';
    toast('Editor reset');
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
      if (currentTab !== 'info') { showTab('info'); return true; }
      return false;
    });
  }

  globalThis.__apkExplorer = {
    analyzePermissions, parsePermissionsInput, validateApkInfo, flattenTree, searchTree,
    normalizeFingerprint, parseActivities, buildManifestXml, diffInfo, formatBytes,
    state: () => ({ entries: flat.length, pkg: original.pkg, permissions: (original.permissions || []).length }),
    xml: () => $.xmlOut.textContent,
  };

  fillInfoForm(original);
  $.edActivities.value = SAMPLE_ACTIVITIES_TEXT;
  syncBaseline(original);
  renderAnalysis(original);
  renderTree();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
