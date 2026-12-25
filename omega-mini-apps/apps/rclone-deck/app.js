// Rclone Deck — command builder based on the official rclone docs.
// Subcommand + source/destination path builder (local, remote:path,
// :backend:path on-the-fly) with common option flags, shell quoting,
// a remote-path classifier, a connection-string builder, saved remotes
// and command history. Builds real rclone command text only — execution
// happens in the user's terminal. Offline, no permissions.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const SUBCOMMANDS = [
  { id: 'config', desc: 'Enter an interactive configuration session.', needsSrc: false, needsDst: false },
  { id: 'copy', desc: 'Copy files from source to dest, skipping already copied.', needsSrc: true, needsDst: true },
  { id: 'sync', desc: 'Make source and dest identical, modifying destination only.', needsSrc: true, needsDst: true, danger: true },
  { id: 'bisync', desc: 'Bidirectional synchronization between two paths.', needsSrc: true, needsDst: true, danger: true },
  { id: 'move', desc: 'Move files from source to dest.', needsSrc: true, needsDst: true, danger: true },
  { id: 'delete', desc: 'Remove the contents of path.', needsSrc: true, needsDst: false, danger: true },
  { id: 'purge', desc: 'Remove the path and all of its contents.', needsSrc: true, needsDst: false, danger: true },
  { id: 'mkdir', desc: 'Make the path if it doesn\u2019t already exist.', needsSrc: true, needsDst: false },
  { id: 'rmdir', desc: 'Remove the (empty) path.', needsSrc: true, needsDst: false },
  { id: 'rmdirs', desc: 'Remove any empty directories under the path.', needsSrc: true, needsDst: false },
  { id: 'check', desc: 'Check if the files in the source and destination match.', needsSrc: true, needsDst: true },
  { id: 'ls', desc: 'List all the objects in the path with size and path.', needsSrc: true, needsDst: false },
  { id: 'lsd', desc: 'List all directories/containers/buckets in the path.', needsSrc: true, needsDst: false },
  { id: 'lsl', desc: 'List all the objects in the path with size, modification time and path.', needsSrc: true, needsDst: false },
  { id: 'md5sum', desc: 'Produce an md5sum file for all the objects in the path.', needsSrc: true, needsDst: false },
  { id: 'sha1sum', desc: 'Produce a sha1sum file for all the objects in the path.', needsSrc: true, needsDst: false },
  { id: 'size', desc: 'Return the total size and number of objects in remote:path.', needsSrc: true, needsDst: false },
  { id: 'version', desc: 'Show the version number.', needsSrc: false, needsDst: false },
  { id: 'cleanup', desc: 'Clean up the remote if possible.', needsSrc: true, needsDst: false },
  { id: 'dedupe', desc: 'Interactively find duplicate files and delete/rename them.', needsSrc: true, needsDst: false },
  { id: 'authorize', desc: 'Remote authorization.', needsSrc: true, needsDst: false, srcLabel: 'Backend name' },
  { id: 'cat', desc: 'Concatenate any files and send them to stdout.', needsSrc: true, needsDst: false },
  { id: 'copyto', desc: 'Copy a single file from source to exact destination (skips already copied).', needsSrc: true, needsDst: true },
  { id: 'completion', desc: 'Output shell completion scripts for rclone.', needsSrc: true, needsDst: false, srcLabel: 'Shell (bash/zsh/fish/powershell)' },
  { id: 'gendocs', desc: 'Output markdown docs for rclone to the directory supplied.', needsSrc: false, needsDst: true, dstLabel: 'Output directory' },
  { id: 'listremotes', desc: 'List all the remotes in the config file.', needsSrc: false, needsDst: false },
  { id: 'mount', desc: 'Mount the remote as a mountpoint.', needsSrc: true, needsDst: true, dstLabel: 'Mountpoint' },
  { id: 'moveto', desc: 'Move a single file or directory from source to exact destination.', needsSrc: true, needsDst: true, danger: true },
  { id: 'obscure', desc: 'Obscure a password for use in the rclone.conf file.', needsSrc: true, needsDst: false, srcLabel: 'Password to obscure' },
  { id: 'cryptcheck', desc: 'Check the integrity of an encrypted remote.', needsSrc: true, needsDst: true },
  { id: 'about', desc: 'Get quota information from the remote.', needsSrc: true, needsDst: false },
];
export const FLAGS = [
  { key: 'interactive', flag: '-i', label: 'interactive' },
  { key: 'dryRun', flag: '-n', label: 'dry-run' },
  { key: 'verbose', flag: '-v', label: 'verbose' },
  { key: 'progress', flag: '-P', label: 'progress' },
  { key: 'checksum', flag: '-c', label: 'checksum' },
  { key: 'ignoreTimes', flag: '-I', label: 'ignore-times' },
  { key: 'update', flag: '-u', label: 'update' },
  { key: 'quiet', flag: '-q', label: 'quiet' },
  { key: 'links', flag: '-l', label: 'links' },
  { key: 'sizeOnly', flag: '--size-only', label: 'size-only' },
  { key: 'ignoreChecksum', flag: '--ignore-checksum', label: 'ignore-checksum' },
  { key: 'ignoreExisting', flag: '--ignore-existing', label: 'ignore-existing' },
  { key: 'trackRenames', flag: '--track-renames', label: 'track-renames' },
  { key: 'fastList', flag: '--fast-list', label: 'fast-list' },
  { key: 'humanReadable', flag: '--human-readable', label: 'human-readable' },
  { key: 'noTraverse', flag: '--no-traverse', label: 'no-traverse' },
  { key: 'immutable', flag: '--immutable', label: 'immutable' },
];
export const NUMOPTS = [
  { key: 'transfers', flag: '--transfers', label: 'transfers', kind: 'int' },
  { key: 'checkers', flag: '--checkers', label: 'checkers', kind: 'int' },
  { key: 'retries', flag: '--retries', label: 'retries', kind: 'int' },
  { key: 'maxDepth', flag: '--max-depth', label: 'max-depth', kind: 'int' },
  { key: 'bwlimit', flag: '--bwlimit', label: 'bwlimit', kind: 'bwlimit' },
  { key: 'minSize', flag: '--min-size', label: 'min-size', kind: 'size' },
  { key: 'maxSize', flag: '--max-size', label: 'max-size', kind: 'size' },
];
export const BACKENDS = ['http', 's3', 'sftp', 'ftp', 'memory', 'local', 'drive', 'crypt', 'alias', 'union', 'webdav', 'mega', 'dropbox', 'onedrive', 'box', 'pcloud'];
export const DESTRUCTIVE = new Set(['sync', 'bisync', 'move', 'delete', 'purge', 'moveto', 'dedupe']);
export const SEED_REMOTES = [
  { name: 'drive', type: 'drive' },
  { name: 'backup', type: 'sftp' },
  { name: 'cryptdrive', type: 'crypt' },
];

export function getSubcommand(id) { return SUBCOMMANDS.find(s => s.id === id) || null; }
export function shellQuote(arg) {
  const s = String(arg ?? '');
  if (s === '') return "''";
  if (/^[A-Za-z0-9_\-./:=,@%+]+$/.test(s)) return s;
  return "'" + s.replace(/'/g, "'\\''") + "'";
}
export function buildRemotePath(kind, name, p) {
  const path = String(p ?? '');
  if (kind === 'remote') return String(name || '') + ':' + path;
  if (kind === 'backend') return ':' + String(name || '') + ':' + path;
  return path;
}
export function validateRemoteName(name) {
  const raw = String(name ?? '');
  const issues = [];
  if (!raw) issues.push('Name is empty.');
  if (raw.startsWith('-')) issues.push('May not start with -.');
  if (raw.startsWith(' ')) issues.push('May not start with a space.');
  if (raw.endsWith(' ')) issues.push('May not end with a space.');
  if (raw && !/^[\p{L}\p{N}_\-+.@ ]+$/u.test(raw)) issues.push('May only contain letters, numbers, _ - . + @ and spaces.');
  const warnings = [];
  if (/^.$/s.test(raw)) warnings.push('Single-character names collide with Windows drive letters — avoid.');
  return { ok: issues.length === 0, issues, warnings };
}
export function parseRemotePath(path) {
  const t = String(path ?? '').trim();
  if (!t) return { kind: 'empty', text: t };
  if (/^[A-Za-z]:[\\/]/.test(t)) return { kind: 'local', text: t, style: 'windows-drive' };
  if (t.startsWith(':')) {
    const body = t.slice(1);
    const colon = body.indexOf(':');
    if (colon === -1) return { kind: 'text', text: t };
    const head = body.slice(0, colon);
    const rest = body.slice(colon + 1);
    const comma = head.indexOf(',');
    if (comma === -1) return { kind: 'backend', text: t, backend: head, paramsRaw: '', path: rest };
    return { kind: 'connection', text: t, base: 'backend', backend: head.slice(0, comma), paramsRaw: head.slice(comma + 1), path: rest };
  }
  const colonIdx = t.indexOf(':');
  const slashIdx = t.search(/[/\\]/);
  if (colonIdx > 0 && (slashIdx === -1 || colonIdx < slashIdx)) {
    const head = t.slice(0, colonIdx);
    const rest = t.slice(colonIdx + 1);
    if (head.includes('/')) return { kind: 'local', text: t, style: t.startsWith('/') || t.startsWith('~') ? 'absolute' : 'relative' };
    const comma = head.indexOf(',');
    if (comma === -1) return { kind: 'remote', text: t, remote: head, path: rest, leadingSlash: rest.startsWith('/') };
    return { kind: 'connection', text: t, base: 'remote', remote: head.slice(0, comma), paramsRaw: head.slice(comma + 1), path: rest };
  }
  return { kind: 'local', text: t, style: t.startsWith('/') || t.startsWith('~') ? 'absolute' : 'relative' };
}
function quoteConnValue(v) {
  const s = String(v ?? '');
  if (!/[:",']/.test(s)) return s;
  return "'" + s.replace(/'/g, "''") + "'";
}
export function parseParamsInput(text) {
  const out = [];
  for (const part of String(text ?? '').split(',')) {
    const p = part.trim();
    if (!p) continue;
    const eqAt = p.indexOf('=');
    if (eqAt === -1) out.push({ k: p, v: null });
    else out.push({ k: p.slice(0, eqAt).trim(), v: p.slice(eqAt + 1).trim() });
  }
  return out;
}
export function buildConnectionString(spec) {
  const params = spec?.params || [];
  const head = spec?.base === 'remote' ? String(spec.name || '') : ':' + String(spec.name || '');
  const paramsStr = params.length
    ? ',' + params.map(p => (p.v === null || p.v === undefined ? p.k : p.k + '=' + quoteConnValue(p.v))).join(',')
    : '';
  return head + paramsStr + ':' + String(spec?.path || '');
}
function numOptValue(kind, raw) {
  const v = String(raw ?? '').trim();
  if (!v) return { present: false };
  if (kind === 'int') {
    if (!/^\d+$/.test(v)) return { present: true, error: 'must be a non-negative integer' };
  } else if (kind === 'bwlimit') {
    if (!/^(\d+\s*[KMGT]?\s*[,;]?)+$/i.test(v)) return { present: true, error: 'expected e.g. 10M or a timetable like 08:00,512k;12:00,off' };
  } else if (kind === 'size') {
    if (!/^\d+(\.\d+)?\s*[KMGT]?$/i.test(v)) return { present: true, error: 'expected e.g. 100k, 2M, 1G' };
  }
  return { present: true, value: v };
}
export function buildCommand(spec) {
  const sub = String(spec?.sub || '');
  const def = getSubcommand(sub);
  if (!def) return { ok: false, command: '', errors: ['Unknown subcommand: ' + sub], danger: false };
  const errors = [];
  const src = String(spec?.src || '');
  const dst = String(spec?.dst || '');
  if (def.needsSrc && !src.trim()) errors.push('Source path is required for ' + sub + '.');
  if (def.needsDst && !dst.trim()) errors.push('Destination path is required for ' + sub + '.');
  const tokens = ['rclone', sub];
  for (const f of FLAGS) {
    if (spec?.flags && spec.flags[f.key]) tokens.push(f.flag);
  }
  for (const n of NUMOPTS) {
    const r = numOptValue(n.kind, spec?.nums ? spec.nums[n.key] : '');
    if (r.error) errors.push(`--${n.label} ${r.error}.`);
    else if (r.present) tokens.push(n.flag, r.value);
  }
  const params = [];
  if (def.needsSrc) params.push(src);
  if (def.needsDst) params.push(dst);
  if (params.some(p => String(p).startsWith('-'))) tokens.push('--');
  for (const p of params) tokens.push(shellQuote(p));
  return { ok: errors.length === 0, command: tokens.join(' '), errors, danger: DESTRUCTIVE.has(sub) || !!def.danger };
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

function init() {
  let remotes = storage.get('rcRemotes', null);
  if (!Array.isArray(remotes)) { remotes = SEED_REMOTES.map(r => ({ ...r })); storage.set('rcRemotes', remotes); }
  let history = storage.get('rcHistory', []) || [];
  let currentTab = 'build';

  const $ = {
    subSel: el('subSel'), subDesc: el('subDesc'), preview: el('cmdPreview'), msg: el('buildMsg'),
    srcBlock: el('srcBlock'), dstBlock: el('dstBlock'), dangerNote: el('dangerNote'), singleNote: el('singleFileNote'),
    flagGrid: el('flagGrid'),
  };
  const sideEls = {
    src: { kind: document.querySelector('.side-kind[data-side="src"]'), remote: document.querySelector('.side-remote[data-side="src"]'), backend: document.querySelector('.side-backend[data-side="src"]'), path: document.querySelector('.side-path[data-side="src"]'), remoteWrap: document.querySelector('.side-remotewrap[data-side="src"]'), backendWrap: document.querySelector('.side-backendwrap[data-side="src"]') },
    dst: { kind: document.querySelector('.side-kind[data-side="dst"]'), remote: document.querySelector('.side-remote[data-side="dst"]'), backend: document.querySelector('.side-backend[data-side="dst"]'), path: document.querySelector('.side-path[data-side="dst"]'), remoteWrap: document.querySelector('.side-remotewrap[data-side="dst"]'), backendWrap: document.querySelector('.side-backendwrap[data-side="dst"]') },
  };

  function renderRemoteOptions() {
    for (const side of ['src', 'dst']) {
      const sel = sideEls[side].remote;
      const prev = sel.value;
      sel.innerHTML = '';
      const names = remotes.length ? remotes.map(r => r.name) : ['drive'];
      for (const n of names) {
        const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o);
      }
      if (names.includes(prev)) sel.value = prev;
    }
    const connRemote = el('connRemote');
    const prevC = connRemote.value;
    connRemote.innerHTML = '';
    const namesC = remotes.length ? remotes.map(r => r.name) : ['drive'];
    for (const n of namesC) {
      const o = document.createElement('option'); o.value = n; o.textContent = n; connRemote.appendChild(o);
    }
    if (namesC.includes(prevC)) connRemote.value = prevC;
  }
  function renderBackendOptions() {
    for (const sel of document.querySelectorAll('.side-backend')) {
      sel.innerHTML = '';
      for (const b of BACKENDS) { const o = document.createElement('option'); o.value = b; o.textContent = ':' + b + ':'; sel.appendChild(o); }
    }
    for (const id of ['newRemoteType', 'connBackend']) {
      const sel = el(id);
      sel.innerHTML = '';
      for (const b of BACKENDS) { const o = document.createElement('option'); o.value = b; o.textContent = b; sel.appendChild(o); }
    }
    el('connBackend').value = 'http';
  }

  function syncSideWrap(side) {
    const els = sideEls[side];
    els.remoteWrap.hidden = els.kind.value !== 'remote';
    els.backendWrap.hidden = els.kind.value !== 'backend';
  }
  function readSide(side) {
    const els = sideEls[side];
    const kind = els.kind.value;
    const name = kind === 'remote' ? els.remote.value : kind === 'backend' ? els.backend.value : '';
    return buildRemotePath(kind, name, els.path.value.trim());
  }
  function readFlags() {
    const flags = {};
    for (const f of FLAGS) {
      const box = $.flagGrid.querySelector(`input[data-key="${f.key}"]`);
      flags[f.key] = !!(box && box.checked);
    }
    return flags;
  }
  function readNums() {
    const nums = {};
    for (const n of NUMOPTS) {
      const inp = document.querySelector(`.num-opt[data-key="${n.key}"]`);
      nums[n.key] = inp ? inp.value : '';
    }
    return nums;
  }
  function currentBuild() {
    return buildCommand({ sub: $.subSel.value, src: readSide('src'), dst: readSide('dst'), flags: readFlags(), nums: readNums() });
  }

  function renderSubMeta() {
    const def = getSubcommand($.subSel.value);
    $.subDesc.textContent = def ? def.desc : '';
    $.srcBlock.hidden = !(def && def.needsSrc);
    $.dstBlock.hidden = !(def && def.needsDst);
    $.dangerNote.hidden = !(def && (DESTRUCTIVE.has(def.id) || def.danger));
    $.singleNote.hidden = !(['copy', 'copyto', 'moveto'].includes($.subSel.value));
    el('srcPathLabel').textContent = def && def.srcLabel ? def.srcLabel : 'Path (e.g. /path/to/dir or Documents)';
  }
  function refreshPreview() {
    renderSubMeta();
    const b = currentBuild();
    $.preview.textContent = b.ok ? b.command : b.errors.join('\n') + '\n— fill the required paths above.';
    $.msg.textContent = '';
    $.msg.classList.remove('ok');
    return b;
  }

  function renderFlagGrid() {
    $.flagGrid.innerHTML = '';
    for (const f of FLAGS) {
      const label = document.createElement('label'); label.className = 'flag-item';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.dataset.key = f.key;
      box.addEventListener('change', refreshPreview);
      const code = document.createElement('code'); code.textContent = f.flag;
      label.append(box, code, document.createTextNode(' ' + f.label));
      $.flagGrid.appendChild(label);
    }
  }
  function setFlag(key, on) {
    const box = $.flagGrid.querySelector(`input[data-key="${key}"]`);
    if (box) box.checked = !!on;
  }

  function renderHistory() {
    const wrap = el('historyList');
    wrap.innerHTML = '';
    for (const h of history) {
      const row = document.createElement('div'); row.className = 'hist-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = h.command;
      const when = document.createElement('span'); when.className = 'sub';
      when.textContent = String(h.ts || '').slice(0, 19).replace('T', ' ');
      txt.append(sub, when);
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy';
      copy.addEventListener('click', () => copyText(h.command, 'Command copied'));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Delete history entry');
      del.addEventListener('click', () => {
        history = history.filter(x => x.id !== h.id);
        storage.set('rcHistory', history);
        renderHistory();
      });
      row.append(txt, copy, del);
      wrap.appendChild(row);
    }
    el('historyEmpty').hidden = history.length > 0;
  }

  function renderRemotes() {
    const wrap = el('remoteList');
    wrap.innerHTML = '';
    for (const r of remotes) {
      const row = document.createElement('div'); row.className = 'remote-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = r.name + ':';
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = 'type = ' + r.type;
      txt.append(strong, sub);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove remote');
      del.addEventListener('click', async () => {
        const okDel = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Remove this remote from the deck list?', message: r.name + ': (your rclone.conf is untouched)', ok: 'Remove', destructive: true })
          : confirm('Remove ' + r.name + ' from the deck list?');
        if (!okDel) return;
        remotes = remotes.filter(x => x.name !== r.name);
        storage.set('rcRemotes', remotes);
        renderRemotes(); renderRemoteOptions(); refreshPreview();
        toast('Remote removed from deck list');
      });
      row.append(txt, del);
      wrap.appendChild(row);
    }
    el('remoteEmpty').hidden = remotes.length > 0;
  }

  function renderReference() {
    const q = el('refSearch').value.trim().toLowerCase();
    const wrap = el('refList');
    wrap.innerHTML = '';
    const list = SUBCOMMANDS.filter(s => !q || (s.id + ' ' + s.desc).toLowerCase().includes(q));
    for (const s of list) {
      const row = document.createElement('div'); row.className = 'cmd-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = 'rclone ' + s.id;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = s.desc;
      txt.append(strong, sub);
      const use = document.createElement('button');
      use.type = 'button'; use.className = 'ag-btn ag-btn-tonal'; use.textContent = 'Use';
      use.addEventListener('click', () => {
        $.subSel.value = s.id;
        refreshPreview();
        showTab('build');
        window.scrollTo({ top: 0 });
      });
      row.append(txt, use);
      wrap.appendChild(row);
    }
    el('refEmpty').hidden = list.length > 0;
  }

  function refreshConn() {
    const base = el('connBase').value;
    el('connBackendWrap').hidden = base !== 'backend';
    el('connRemoteWrap').hidden = base !== 'remote';
    const name = base === 'remote' ? el('connRemote').value : el('connBackend').value;
    const conn = buildConnectionString({ base, name, params: parseParamsInput(el('connParams').value), path: el('connPath').value.trim() });
    el('connOut').textContent = conn;
    return conn;
  }

  // events
  $.subSel.addEventListener('change', refreshPreview);
  for (const sel of document.querySelectorAll('.side-kind')) {
    sel.addEventListener('change', () => { syncSideWrap(sel.dataset.side); refreshPreview(); });
  }
  for (const inp of document.querySelectorAll('.side-remote,.side-backend,.side-path')) {
    inp.addEventListener('input', refreshPreview);
    inp.addEventListener('change', refreshPreview);
  }
  for (const inp of document.querySelectorAll('.num-opt')) {
    inp.addEventListener('input', refreshPreview);
  }
  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset;
      if (preset === 'list') {
        $.subSel.value = 'lsd';
        sideEls.src.kind.value = 'remote'; syncSideWrap('src');
        sideEls.src.path.value = '';
      } else if (preset === 'copy') {
        $.subSel.value = 'copy';
        sideEls.src.kind.value = 'local'; syncSideWrap('src'); sideEls.src.path.value = '/path/to/dir';
        sideEls.dst.kind.value = 'remote'; syncSideWrap('dst'); sideEls.dst.path.value = 'backup';
      } else if (preset === 'syncsafe') {
        $.subSel.value = 'sync';
        sideEls.src.kind.value = 'local'; syncSideWrap('src'); sideEls.src.path.value = '/path/to/dir';
        sideEls.dst.kind.value = 'remote'; syncSideWrap('dst'); sideEls.dst.path.value = 'backup';
        setFlag('interactive', true); setFlag('dryRun', true);
      }
      refreshPreview();
      AG?.device?.haptic?.('selection');
    });
  });
  el('copyCmdBtn').addEventListener('click', () => {
    const b = currentBuild();
    if (!b.ok) { $.msg.textContent = b.errors.join(' '); return; }
    copyText(b.command, 'Command copied');
  });
  el('saveCmdBtn').addEventListener('click', () => {
    const b = currentBuild();
    if (!b.ok) { $.msg.textContent = b.errors.join(' '); return; }
    history.unshift({ id: uid('h'), ts: new Date().toISOString(), command: b.command });
    storage.set('rcHistory', history);
    renderHistory();
    $.msg.textContent = 'Saved to history.';
    $.msg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Command saved');
  });
  el('clearHistoryBtn').addEventListener('click', async () => {
    if (!history.length) return;
    const okClear = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Clear command history?', message: history.length + ' saved command(s) removed.', ok: 'Clear', destructive: true })
      : confirm('Clear command history?');
    if (!okClear) return;
    history = [];
    storage.set('rcHistory', history);
    renderHistory();
    toast('History cleared');
  });

  el('addRemoteBtn').addEventListener('click', () => {
    const msg = el('remoteMsg');
    const name = el('newRemoteName').value.trim();
    const v = validateRemoteName(name);
    if (!v.ok) { msg.textContent = v.issues.join(' '); msg.classList.remove('ok'); return; }
    if (remotes.some(r => r.name === name)) { msg.textContent = 'A remote named "' + name + '" is already in the list.'; msg.classList.remove('ok'); return; }
    remotes.push({ name, type: el('newRemoteType').value });
    storage.set('rcRemotes', remotes);
    el('newRemoteName').value = '';
    msg.textContent = `Added ${name}: (remember to create it for real with 'rclone config').` + (v.warnings.length ? ' ' + v.warnings.join(' ') : '');
    msg.classList.add('ok');
    renderRemotes(); renderRemoteOptions();
    AG?.device?.haptic?.('success');
  });

  el('parseBtn').addEventListener('click', () => {
    const p = parseRemotePath(el('parseInput').value);
    let text = 'kind = ' + p.kind;
    if (p.kind === 'local') text += `\nstyle = ${p.style}`;
    if (p.kind === 'remote') text += `\nremote = ${p.remote}\npath = ${p.path || '(root)'}` + (p.leadingSlash ? '\nnote = leading / — root on FTP/SFTP/business-Dropbox, same dir elsewhere (prefer no slash)' : '');
    if (p.kind === 'backend') text += `\nbackend = ${p.backend}\npath = ${p.path || '(root)'}`;
    if (p.kind === 'connection') text += `\nbase = ${p.base}\n${p.base === 'remote' ? 'remote = ' + p.remote : 'backend = ' + p.backend}\nparams = ${p.paramsRaw || '(none)'}\npath = ${p.path || '(root)'}`;
    if (p.kind === 'empty') text += '\nEnter a path first.';
    if (p.kind === 'text') text += '\nNot recognized as a remote path — check the syntax in the Guide tab.';
    el('parseOut').textContent = text;
  });

  el('connBase').addEventListener('change', refreshConn);
  for (const inp of [el('connParams'), el('connPath'), el('connBackend'), el('connRemote')]) {
    inp.addEventListener('input', refreshConn);
    inp.addEventListener('change', refreshConn);
  }
  el('connCopyBtn').addEventListener('click', () => {
    copyText(refreshConn(), 'Connection string copied');
    el('connMsg').textContent = 'Copied — quote it in your shell if it contains spaces or special chars.';
  });

  el('refSearch').addEventListener('input', renderReference);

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
      if (currentTab !== 'build') { showTab('build'); return true; }
      return false;
    });
  }

  globalThis.__rcloneDeck = {
    buildCommand, parseRemotePath, buildConnectionString, buildRemotePath, shellQuote,
    validateRemoteName, parseParamsInput, getSubcommand,
    state: () => ({ remotes: remotes.length, history: history.length, sub: $.subSel.value }),
    preview: () => $.preview.textContent,
    storedRemotes: () => remotes,
    storedHistory: () => history,
  };

  // init selects
  $.subSel.innerHTML = '';
  for (const s of SUBCOMMANDS) {
    const o = document.createElement('option'); o.value = s.id; o.textContent = s.id; $.subSel.appendChild(o);
  }
  $.subSel.value = 'copy';
  renderBackendOptions();
  renderRemoteOptions();
  renderFlagGrid();
  syncSideWrap('src'); syncSideWrap('dst');
  sideEls.src.path.value = '/path/to/dir';
  sideEls.dst.kind.value = 'remote'; syncSideWrap('dst');
  sideEls.dst.path.value = 'backup';
  renderHistory();
  renderRemotes();
  renderReference();
  refreshConn();
  refreshPreview();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
