// SSH Host Vault for ConnectBot users — offline companion, NOT an SSH client.
// Stores host metadata only (nickname/host/port/user/auth-method/notes).
// Passwords and private keys are rejected by design and never stored.
// Content snapshot: github.com/connectbot/connectbot README, 15 Dec 2026.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const STATUSES = ['works', 'untested', 'needs-setup', 'problem'];
export const AUTH_METHODS = ['password', 'publickey', 'certificate', 'ask', 'other'];

// ------------------------------------------------------------------ security
export function containsSecret(text) {
  const t = String(text ?? '');
  if (/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(t)) return true;
  if (/\b(password|passwd|pwd|passphrase)\s*[:=]/i.test(t)) return true;
  return false;
}
export function findSecretField(fields = {}) {
  for (const [k, v] of Object.entries(fields)) {
    if (typeof v === 'string' && containsSecret(v)) return k;
  }
  return null;
}

// ---------------------------------------------------------------- validation
const HOST_CHARS = /^[A-Za-z0-9.\-_:[\]%]+$/;
const USER_RE = /^[A-Za-z0-9._-]+$/;

export function validateHostProfile(input = {}, existing = [], editingId = null) {
  const nickname = String(input.nickname || '').trim();
  const host = String(input.host || '').trim();
  const user = String(input.username || '').trim();
  const portRaw = String(input.port ?? '22').trim();
  if (!nickname) return 'Nickname is required.';
  if (containsSecret(nickname) || containsSecret(input.notes) || containsSecret(input.identityLabel) || containsSecret(input.jump)) {
    return 'That looks like a secret (password or private key). Passwords and keys stay in ConnectBot only — remove it and save again.';
  }
  if (!host) return 'Hostname/IP is required.';
  if (/:\/\//.test(host)) return 'Paste the hostname only, without ssh:// — the vault builds the URI for you.';
  if (/\s/.test(host) || !HOST_CHARS.test(host)) return 'Hostname/IP may only contain letters, digits, . - _ : [ ] %.';
  if (!user) return 'Username is required.';
  if (!USER_RE.test(user)) return 'Username may only contain letters, digits, . _ -.';
  if (!/^\d+$/.test(portRaw)) return 'Port must be a whole number (default 22).';
  const port = Number(portRaw);
  if (port < 1 || port > 65535) return 'Port must be between 1 and 65535.';
  const dup = existing.find(h => h.id !== editingId
    && String(h.host).toLowerCase() === host.toLowerCase()
    && String(h.username).toLowerCase() === user.toLowerCase()
    && Number(h.port) === port);
  if (dup) return `“${dup.nickname}” already has this exact host + port + username.`;
  return null;
}

export function normalizeProfile(input = {}, now = Date.now(), id = null) {
  return {
    id: id || `${now}-${Math.random().toString(36).slice(2, 8)}`,
    nickname: String(input.nickname || '').trim(),
    host: String(input.host || '').trim(),
    port: Number(String(input.port ?? '22').trim()) || 22,
    username: String(input.username || '').trim(),
    auth: AUTH_METHODS.includes(input.auth) ? input.auth : 'publickey',
    identityLabel: String(input.identityLabel || '').trim(),
    jump: String(input.jump || '').trim(),
    tags: String(input.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    status: STATUSES.includes(input.status) ? input.status : 'untested',
    notes: String(input.notes || '').trim(),
    createdAt: now,
  };
}

// ---------------------------------------------------------- command builders
function bracketHost(host) {
  const h = String(host || '').trim();
  return h.includes(':') && !h.startsWith('[') ? `[${h}]` : h;
}
export function buildSshCommand(p) {
  const parts = ['ssh'];
  if (Number(p.port) && Number(p.port) !== 22) parts.push('-p', String(p.port));
  const ident = String(p.identityLabel || '').trim();
  if (p.auth === 'publickey' && /^[\w.\/-]+$/.test(ident)) parts.push('-i', ident);
  const jump = String(p.jump || '').trim();
  if (/^[\w.\-]+@[\w.\-]+$/.test(jump) || /^[\w.\-]+$/.test(jump)) parts.push('-J', jump);
  parts.push(`${p.username}@${bracketHost(p.host)}`);
  return parts.join(' ');
}
export function buildSshUri(p) {
  const port = Number(p.port) && Number(p.port) !== 22 ? `:${p.port}` : '';
  return `ssh://${p.username}@${bracketHost(p.host)}${port}`;
}
export function recommendBuild(needsPlayServices) {
  return needsPlayServices
    ? { build: 'google', headline: 'google build', detail: 'Uses Google Play Services to handle upgrading the cryptography provider. Easiest overall via Google Play.' }
    : { build: 'oss', headline: 'oss build', detail: 'Includes the cryptography provider in the APK (a few megabytes larger) — no Google Play Services needed for crypto upgrades.' };
}

// ------------------------------------------------------------------- queries
export function hostCounts(hosts = []) {
  const c = { all: hosts.length, works: 0, untested: 0, 'needs-setup': 0, problem: 0 };
  for (const h of hosts) if (STATUSES.includes(h.status)) c[h.status]++;
  return c;
}
export function filterHosts(hosts = [], { status = 'all', query = '' } = {}) {
  const q = String(query).trim().toLowerCase();
  return hosts.filter(h => {
    if (status !== 'all' && h.status !== status) return false;
    if (!q) return true;
    return `${h.nickname} ${h.host} ${h.username} ${h.auth} ${h.identityLabel || ''} ${h.jump || ''} ${(h.tags || []).join(' ')} ${h.notes || ''}`.toLowerCase().includes(q);
  });
}
export function buildVaultMarkdown(hosts = []) {
  const c = hostCounts(hosts);
  const lines = [
    '# SSH Host Vault (metadata only — no passwords or private keys)',
    '',
    `${c.all} hosts · ${c.works} works · ${c.untested} untested · ${c['needs-setup']} needs key/setup · ${c.problem} problem`,
    '',
  ];
  for (const h of hosts) {
    lines.push(`## ${h.nickname} — ${h.status}`);
    lines.push(`- ${h.username}@${h.host}:${h.port} · auth: ${h.auth}${h.identityLabel ? ` · key label: ${h.identityLabel}` : ''}${h.jump ? ` · jump: ${h.jump}` : ''}`);
    lines.push(`- ${buildSshCommand(h)}`);
    if ((h.tags || []).length) lines.push(`- Tags: ${h.tags.join(', ')}`);
    if (h.notes) lines.push(`- Notes: ${h.notes}`);
    lines.push('');
  }
  lines.push('Passwords/passphrases/private keys are never stored in this vault — they live in ConnectBot only.');
  return lines.join('\n');
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) {
  if (AG?.ui?.toast) AG.ui.toast(msg);
  else console.log('toast:', msg);
}
async function copyText(text, what = 'Copied') {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('clipboard unavailable');
    AG?.device?.haptic?.('success');
    toast(what);
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press to select and copy manually');
  }
}

function init() {
  let hosts = storage.get('hosts', []) || [];
  let filter = 'all';
  let editingId = null;
  let currentTab = 'hosts';

  const F = {
    nickname: el('hNickname'), host: el('hHost'), port: el('hPort'), user: el('hUser'),
    auth: el('hAuth'), identity: el('hIdentity'), jump: el('hJump'),
    status: el('hStatus'), tags: el('hTags'), notes: el('hNotes'),
  };
  function readForm() {
    return {
      nickname: F.nickname.value, host: F.host.value, port: F.port.value || '22',
      username: F.user.value, auth: F.auth.value, identityLabel: F.identity.value,
      jump: F.jump.value, status: F.status.value, tags: F.tags.value, notes: F.notes.value,
    };
  }
  function fillForm(h) {
    F.nickname.value = h.nickname || ''; F.host.value = h.host || '';
    F.port.value = String(h.port || 22); F.user.value = h.username || '';
    F.auth.value = h.auth || 'publickey'; F.identity.value = h.identityLabel || '';
    F.jump.value = h.jump || ''; F.status.value = h.status || 'untested';
    F.tags.value = (h.tags || []).join(', '); F.notes.value = h.notes || '';
  }
  function clearForm() {
    for (const k of ['nickname', 'host', 'user', 'identity', 'jump', 'tags', 'notes']) F[k].value = '';
    F.port.value = '22'; F.auth.value = 'publickey'; F.status.value = 'untested';
    editingId = null;
    el('formTitle').textContent = 'Add a host profile';
    el('saveHostBtn').textContent = 'Save host profile';
    el('cancelEditBtn').hidden = true;
    el('formMsg').textContent = '';
  }
  function saveHosts() { storage.set('hosts', hosts); }

  el('hostForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const input = readForm();
    const err = validateHostProfile(input, hosts, editingId);
    const msg = el('formMsg');
    if (err) { msg.textContent = err; msg.classList.remove('ok'); return; }
    if (editingId) {
      const i = hosts.findIndex(h => h.id === editingId);
      if (i >= 0) hosts[i] = { ...normalizeProfile(input, hosts[i].createdAt || Date.now(), editingId), createdAt: hosts[i].createdAt || Date.now() };
      msg.textContent = 'Profile updated.'; msg.classList.add('ok');
    } else {
      const item = normalizeProfile(input);
      hosts.unshift(item);
      msg.textContent = `Saved “${item.nickname}”. Now connect in ConnectBot — credentials stay there.`;
      msg.classList.add('ok');
    }
    saveHosts();
    F.nickname.value = ''; F.host.value = ''; F.user.value = ''; F.identity.value = ''; F.jump.value = ''; F.tags.value = ''; F.notes.value = ''; F.port.value = '22';
    editingId = null;
    el('formTitle').textContent = 'Add a host profile';
    el('saveHostBtn').textContent = 'Save host profile';
    el('cancelEditBtn').hidden = true;
    AG?.device?.haptic?.('success');
    renderHosts();
  });
  el('cancelEditBtn').addEventListener('click', clearForm);

  el('hostSearch').addEventListener('input', renderHosts);
  el('statusChips').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-filter]');
    if (!btn) return;
    filter = btn.dataset.filter;
    document.querySelectorAll('#statusChips .ag-chip').forEach(c => {
      const on = c.dataset.filter === filter;
      c.classList.toggle('is-selected', on);
      c.setAttribute('aria-pressed', String(on));
    });
    renderHosts();
  });

  function statusBadge(h) {
    const s = document.createElement('span');
    s.className = 'ag-badge st-' + h.status;
    s.textContent = h.status === 'needs-setup' ? 'Needs key/setup' : h.status[0].toUpperCase() + h.status.slice(1);
    return s;
  }
  function actionBtn(label, cls, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ag-btn ag-btn-sm ' + cls; b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }
  function renderHosts() {
    const c = hostCounts(hosts);
    el('hostStats').textContent = hosts.length
      ? `${c.all} hosts · ${c.works} works · ${c.untested} untested · ${c['needs-setup']} needs key/setup · ${c.problem} problem`
      : 'No hosts saved yet.';
    const visible = filterHosts(hosts, { status: filter, query: el('hostSearch').value });
    const list = el('hostList');
    list.innerHTML = '';
    for (const h of visible) {
      const card = document.createElement('div');
      card.className = 'ag-card ag-card-outlined host-card';
      const head = document.createElement('div'); head.className = 'host-head';
      const title = document.createElement('span'); title.className = 'host-title'; title.textContent = h.nickname;
      head.append(title, statusBadge(h));
      const sub = document.createElement('div'); sub.className = 'host-sub ag-selectable';
      sub.textContent = `${h.username}@${h.host}:${h.port}`;
      const meta = document.createElement('div'); meta.className = 'host-meta';
      const authNames = { password: 'Password in ConnectBot', publickey: 'Public key', certificate: 'Certificate', ask: 'Ask every time', other: 'Other' };
      for (const t of [authNames[h.auth] || h.auth, ...(h.identityLabel ? [`key: ${h.identityLabel}`] : []), ...(h.jump ? [`jump: ${h.jump}`] : []), ...(h.tags || [])]) {
        const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral'; b.textContent = t; meta.appendChild(b);
      }
      card.append(head, sub, meta);
      if (h.notes) {
        const n = document.createElement('p'); n.className = 'host-notes ag-body-s'; n.textContent = h.notes; card.appendChild(n);
      }
      const actions = document.createElement('div'); actions.className = 'host-actions';
      actions.append(
        actionBtn('Copy ssh ↗', '', () => copyText(buildSshCommand(h), 'ssh command copied')),
        actionBtn('Copy ssh://', 'ag-btn-tonal', () => copyText(buildSshUri(h), 'ssh:// URI copied')),
      );
      if (h.status !== 'works') {
        actions.appendChild(actionBtn('✓ Works', 'ag-btn-tonal', () => {
          const x = hosts.find(y => y.id === h.id); if (x) { x.status = 'works'; saveHosts(); renderHosts(); }
        }));
      }
      actions.appendChild(actionBtn('Edit', 'ag-btn-tonal', () => {
        editingId = h.id; fillForm(h);
        el('formTitle').textContent = `Edit “${h.nickname}”`;
        el('saveHostBtn').textContent = 'Save changes';
        el('cancelEditBtn').hidden = false;
        el('formMsg').textContent = '';
        showTab('add');
      }));
      const spacer = document.createElement('span'); spacer.className = 'grow';
      const del = actionBtn('✕', 'ag-btn-danger icon-btn', async () => {
        const ok = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Remove this host?', message: h.nickname, ok: 'Remove', destructive: true })
          : confirm('Remove this host?');
        if (!ok) return;
        hosts = hosts.filter(x => x.id !== h.id);
        if (editingId === h.id) clearForm();
        saveHosts(); renderHosts(); toast('Removed');
      });
      del.setAttribute('aria-label', 'Remove host');
      actions.append(spacer, del);
      card.appendChild(actions);
      list.appendChild(card);
    }
    el('hostEmpty').hidden = visible.length > 0;
    el('hostEmptyText').textContent = hosts.length
      ? 'Nothing matches this filter/search.'
      : 'Add your first host profile — metadata only, no passwords or keys.';
  }
  renderHosts();

  el('copyVaultBtn').addEventListener('click', () => {
    if (!hosts.length) { toast('Vault is empty — nothing to copy yet'); return; }
    copyText(buildVaultMarkdown(hosts), 'Vault copied (metadata only)');
  });
  el('shareVaultBtn').addEventListener('click', async () => {
    if (!hosts.length) { toast('Vault is empty — nothing to share yet'); return; }
    const text = buildVaultMarkdown(hosts);
    if (AG?.device?.share) await AG.device.share({ title: 'SSH Host Vault (metadata only)', text });
    else copyText(text);
  });
  el('gotoAddBtn').addEventListener('click', () => showTab('add'));

  // guide build picker
  function renderBuild() {
    const need = el('playServicesSwitch').checked;
    const r = recommendBuild(need);
    const out = el('buildOut');
    out.innerHTML = '';
    const big = document.createElement('p'); big.className = 'big'; big.textContent = r.headline;
    const det = document.createElement('p'); det.textContent = r.detail;
    out.append(big, det);
  }
  el('playServicesSwitch').addEventListener('change', renderBuild);
  renderBuild();

  // tabs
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
      if (currentTab !== 'hosts') { showTab('hosts'); return true; }
      return false;
    });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
