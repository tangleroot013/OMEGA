// Mister Download Manager — dashboard + offline queue planner.
// Content is a snapshot of the README at github.com/anefzaoui/misterdownloadmanager
// (fetched 15 Dec 2026). No network, no permissions: AntiGem.storage only.
// This app plans downloads; it does not download anything itself.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

// ------------------------------------------------------------ platform picker
export const PLATFORMS = {
  windows: {
    label: 'Windows 10 / 11',
    archs: ['x64', 'ARM64', '32-bit (x86)'],
    variants: ['Setup installer', 'Portable zip', 'Plain programs zip'],
    notes: {
      'Setup installer': 'Not sure? Take this one: installs MDM, connects it to your browser and asks your language.',
      'Portable zip': 'No install: unzip and run from a USB stick. Everything stays in its folder.',
      'Plain programs zip': 'The plain programs without an installer.',
    },
  },
  win7: {
    label: 'Windows 7 SP1',
    archs: ['x64', '32-bit (x86)'],
    variants: ['Setup installer', 'Zip programs'],
    notes: {
      'Setup installer': 'For Windows 7 SP1 (from version 0.6.0). Tried on Windows 7 VMs, not yet on a real Windows 7 PC.',
      'Zip programs': 'For Windows 7 SP1, zip form (from version 0.6.0).',
    },
  },
  linux: {
    label: 'Linux',
    archs: ['x86_64', 'ARM64'],
    variants: ['.deb', '.rpm', 'AppImage', '.tar.gz'],
    notes: {
      '.deb': "Ubuntu, Debian, Mint, Pop!_OS: sudo apt install ./<file>.deb",
      '.rpm': 'Fedora, openSUSE, RHEL: sudo dnf install ./<file>.rpm',
      'AppImage': 'Any Linux. Make it executable and run it.',
      '.tar.gz': 'The plain programs, for any distribution.',
    },
  },
  macos: {
    label: 'macOS 11+',
    archs: ['Apple Silicon (ARM64)', 'Intel (x86_64)'],
    variants: ['.dmg'],
    notes: { '.dmg': 'Open the .dmg and drag MDM to Applications. It is not notarized yet: right-click the app and choose Open the first time.' },
  },
  android: {
    label: 'Android',
    archs: ['Universal APK', 'Specific processor'],
    variants: ['APK'],
    notes: {
      'APK': 'From version 0.6.0 the download page has per-processor APKs plus a universal one (Android 8.0+). Google Play is coming soon.',
    },
  },
};

export function pickDownload(os, arch, variant) {
  const p = PLATFORMS[os];
  if (!p) return { file: '…', note: 'Pick a system first.' };
  const note = p.notes?.[variant] || '';
  let file = '…';
  if (os === 'windows') {
    const a = arch === 'ARM64' ? 'arm64' : arch === '32-bit (x86)' ? 'x86' : 'x64';
    if (variant === 'Setup installer') file = a === 'x64' ? '…-setup.exe' : `…-setup-${a}.exe`;
    else if (variant === 'Portable zip') file = a === 'x64' ? '…-portable.zip' : `…-portable-${a}.zip`;
    else file = a === 'x64' ? '…-x64.zip' : `…-${a}.zip`;
  } else if (os === 'win7') {
    const a = arch === 'x64' ? 'x64' : 'x86';
    file = variant === 'Setup installer' ? `…-setup-win7-${a}.exe` : `…-win7-${a}.zip`;
  } else if (os === 'linux') {
    const suffix = variant === '.deb' ? '.deb' : variant === '.rpm' ? '.rpm' : variant === 'AppImage' ? '.AppImage' : '.tar.gz';
    file = `…-linux-${arch}${suffix}`;
  } else if (os === 'macos') {
    file = arch.startsWith('Apple') ? '…-macos-arm64.dmg' : '…-macos-x86_64.dmg';
  } else if (os === 'android') {
    file = arch === 'Universal APK' ? '…-android-universal.apk' : '…-android-<processor>.apk';
  }
  return { file, note };
}

// --------------------------------------------------------------------- queue
export const TYPES = ['direct', 'video', 'magnet', 'torrent', 'gallery', 'other'];
export const STATUSES = ['queued', 'active', 'paused', 'done'];

export function validateUrl(rawUrl, type) {
  const u = String(rawUrl || '').trim();
  if (!u) return 'Paste a link first.';
  if (type === 'magnet') return u.startsWith('magnet:?') ? null : 'Magnet items must start with magnet:? — paste the full magnet link.';
  if (type === 'torrent') return (u.toLowerCase().endsWith('.torrent') || /^https?:\/\//i.test(u)) ? null : 'Torrent items need a .torrent file name/link or an http(s) link.';
  return /^https?:\/\//i.test(u) ? null : 'Direct, video and gallery links must start with http:// or https://.';
}

export function deriveTitle(rawUrl, type) {
  const u = String(rawUrl || '').trim();
  if (type === 'magnet' || u.startsWith('magnet:')) {
    try {
      const dn = new URL(u).searchParams.get('dn');
      if (dn) return decodeURIComponent(dn);
    } catch (e) { /* fall through */ }
    return 'Magnet link';
  }
  try {
    const url = new URL(u);
    const base = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || '');
    return base || url.hostname;
  } catch (e) {
    return u.length > 64 ? u.slice(0, 61) + '…' : u;
  }
}

export function makeItem(fields, now = Date.now()) {
  return {
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    url: String(fields.url || '').trim(),
    title: fields.title || deriveTitle(fields.url, fields.type),
    type: fields.type || 'direct',
    category: fields.category || 'General',
    priority: fields.priority || 'normal',
    device: fields.device || 'Undecided',
    notes: String(fields.notes || '').trim(),
    status: 'queued',
    prevStatus: null,
    createdAt: now,
  };
}

export function queueCounts(items = []) {
  const c = { all: items.length, queued: 0, active: 0, paused: 0, done: 0 };
  for (const it of items) if (STATUSES.includes(it.status)) c[it.status]++;
  return c;
}

export function filterQueue(items = [], { status = 'all', query = '' } = {}) {
  const q = String(query).trim().toLowerCase();
  return items.filter(it => {
    if (status !== 'all' && it.status !== status) return false;
    if (!q) return true;
    return `${it.title} ${it.url} ${it.type} ${it.category} ${it.notes} ${it.device}`.toLowerCase().includes(q);
  });
}

export function moveItem(items = [], id, dir) {
  const next = items.slice();
  const i = next.findIndex(it => it.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= next.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function buildQueueMarkdown(items = []) {
  const c = queueCounts(items);
  const lines = [
    `# Mister Download Manager — queue (${c.all} items)`,
    '',
    `Queued ${c.queued} · Active in MDM ${c.active} · Paused ${c.paused} · Done ${c.done}`,
    '',
  ];
  for (const st of STATUSES) {
    const group = items.filter(it => it.status === st);
    if (!group.length) continue;
    lines.push(`## ${st === 'active' ? 'Active in MDM' : st[0].toUpperCase() + st.slice(1)}`);
    for (const it of group) {
      lines.push(`- [${st === 'done' ? 'x' : ' '}] ${it.title} — ${it.type} · ${it.category} · ${it.priority} priority · on: ${it.device}`);
      lines.push(`  ${it.url}`);
      if (it.notes) lines.push(`  Note: ${it.notes}`);
    }
    lines.push('');
  }
  lines.push('Planned with the Mister Download Manager dashboard (offline). Download these in Mister Download Manager itself.');
  return lines.join('\n');
}

// ------------------------------------------------------------------ features
export const FEATURES = [
  {
    group: 'Faster, and it doesn’t give up',
    items: [
      ['Speeds up every download', 'Fetches parts of the file at the same time, until the last byte.'],
      ['Resumes after anything', 'Crash, restart or dropped connection — and an expired link: “Refresh download address” waits for the new one from your browser/clipboard, checks it is the same file, and goes on.'],
      ['Retries by itself', 'When the network or a busy server makes a download fail.'],
      ['Mirrors', 'Give a download other addresses of the same file; parts come from all of them, each checked to be the same file.'],
      ['Site rules', 'User-Agent, headers, connection count, browser-style connecting and a proxy per site.'],
      ['Speed limits', 'Limit one download or all of them, and see what the limit does.'],
      ['Tells you why it can’t connect', 'Antivirus, firewall, proxy, DNS or VPN — with steps for that very program.'],
    ],
  },
  {
    group: 'Videos, galleries and torrents',
    items: [
      ['Downloads videos from web pages', 'Pick quality, sound language, subtitles, a part, MP4 or MKV; playlists from a template; thumbnail as cover. Sign-in videos use your browser’s cookies or a cookies.txt that never leaves your computer.'],
      ['Galleries & live streams', 'Image galleries with gallery-dl; stop and keep a live stream; preview a video/song (incl. HLS/DASH) while it downloads.'],
      ['Torrents and magnet links, fully', 'Pick files by name, *.srt or regex; priorities; rename inside the torrent; encrypted connections, web seeds, your trackers, watched folder, RSS. Sharing only once you say yes.'],
      ['Debrid accounts (experimental)', 'Real-Debrid, AllDebrid, Premiumize, TorBox, Mega-Debrid: file-host links through your own account.'],
    ],
  },
  {
    group: 'Many links, the way you work',
    items: [
      ['Catches browser downloads', 'Firefox, Chrome, Edge, Brave, Opera, Vivaldi, Helium — and gives them back when MDM isn’t running. Pause-on-site and “all images on a page” in the extension.'],
      ['Link grabber & batch download', 'Sorts links into packages, handles magnets, FTP folders, “Index of” pages, Hugging Face models and GitHub releases, straight into your chosen queue.'],
      ['Only some files from a .zip', 'Preview lists the contents; tick only what you want. Archives are tested on completion.'],
      ['Categories', 'By file type, each with its own folder (or one folder for everything) — a category can be limited to some sites.'],
      ['Downloads overnight', 'Queues + scheduler that can wake the computer, then shut it down or exit MDM. Drag downloads between queues.'],
      ['Takes your setup along', 'Export/import settings, back up the download list, move an unfinished download to another computer as one .mdmpart file.'],
      ['Statistics', 'How much, how fast, from which sites, how reliably — kept on your computer only.'],
    ],
  },
  {
    group: 'On every device',
    items: [
      ['On your phone', 'MDM for Android: its own finger-friendly interface, built-in browser with ad/tracker blocker, background downloads with notifications, links shared into it.'],
      ['On a server', 'Run it without a window on a NAS (Docker, Unraid).'],
      ['From scripts and assistants', 'IDM-compatible command-line switches, a CLI tool, a local API, aria2 RPC for AriaNg, and an MCP server for Claude/Cursor/VS Code.'],
      ['Through your VPN only', 'Hold every download to one network adapter with a kill switch, and choose an encrypted DNS.'],
      ['Looks and speaks your way', 'Classic/Native/High-contrast/Metro/Adwaita/Breeze/Luna/Aero/Aqua/Emerald themes plus your own; 87 languages; day and dark mode; portable USB version.'],
      ['Stays out of your way', 'Pop-ups wait during full-screen games/video/presentations; a 10,000-download list still scrolls smoothly; works from the keyboard and with screen readers.'],
    ],
  },
];

export function filterFeatures(query = '') {
  const q = String(query).trim().toLowerCase();
  if (!q) return FEATURES;
  const out = [];
  for (const g of FEATURES) {
    const items = g.items.filter(([t, d]) => `${t} ${d} ${g.group}`.toLowerCase().includes(q));
    if (items.length) out.push({ group: g.group, items });
  }
  return out;
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) {
  if (AG?.ui?.toast) AG.ui.toast(msg);
  else console.log('toast:', msg);
}
async function copyText(text) {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('clipboard unavailable');
    AG?.device?.haptic?.('success');
    toast('Copied');
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press to select and copy manually');
  }
}

function init() {
  let queue = storage.get('queue', []) || [];
  let filter = 'all';
  let currentTab = 'home';

  // --- platform picker
  const pfOs = el('pfOs'), pfArch = el('pfArch'), pfVar = el('pfVariant');
  for (const [key, p] of Object.entries(PLATFORMS)) {
    const o = document.createElement('option');
    o.value = key; o.textContent = p.label;
    pfOs.appendChild(o);
  }
  function fillArchVar() {
    const p = PLATFORMS[pfOs.value];
    const a0 = pfArch.value, v0 = pfVar.value;
    pfArch.innerHTML = ''; pfVar.innerHTML = '';
    for (const a of p.archs) { const o = document.createElement('option'); o.value = a; o.textContent = a; pfArch.appendChild(o); }
    for (const v of p.variants) { const o = document.createElement('option'); o.value = v; o.textContent = v; pfVar.appendChild(o); }
    if (p.archs.includes(a0)) pfArch.value = a0;
    if (p.variants.includes(v0)) pfVar.value = v0;
    renderPick();
  }
  function renderPick() {
    const r = pickDownload(pfOs.value, pfArch.value, pfVar.value);
    el('pfResult').textContent = r.file;
    el('pfNote').textContent = r.note;
  }
  pfOs.addEventListener('change', fillArchVar);
  pfArch.addEventListener('change', renderPick);
  pfVar.addEventListener('change', renderPick);
  el('pfCopy').addEventListener('click', () => copyText(el('pfResult').textContent));
  fillArchVar();

  // --- queue
  function saveQueue() { storage.set('queue', queue); }
  function qMsg(text, ok = false) {
    const m = el('queueMsg');
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
  }
  el('queueForm').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const url = el('qUrl').value.trim();
    const type = el('qType').value;
    const err = validateUrl(url, type);
    if (err) { qMsg(err); el('qUrl').focus(); return; }
    const item = makeItem({
      url, type,
      category: el('qCat').value,
      priority: el('qPri').value,
      device: el('qDevice').value,
      notes: el('qNotes').value,
    });
    queue.unshift(item);
    saveQueue();
    el('qUrl').value = ''; el('qNotes').value = '';
    qMsg(`Added “${item.title}” to the queue.`, true);
    AG?.device?.haptic?.('success');
    renderQueue();
    el('qUrl').focus();
  });

  el('statusChips').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-filter]');
    if (!btn) return;
    filter = btn.dataset.filter;
    document.querySelectorAll('#statusChips .ag-chip').forEach(c => {
      const on = c.dataset.filter === filter;
      c.classList.toggle('is-selected', on);
      c.setAttribute('aria-pressed', String(on));
    });
    renderQueue();
  });
  el('queueSearch').addEventListener('input', renderQueue);

  function statusBadge(it) {
    const s = document.createElement('span');
    s.className = 'ag-badge st-' + it.status;
    s.textContent = it.status === 'active' ? 'Active in MDM' : it.status[0].toUpperCase() + it.status.slice(1);
    return s;
  }
  function priBadge(it) {
    const s = document.createElement('span');
    s.className = 'ag-badge ag-badge-neutral' + (it.priority === 'high' ? ' pri-high' : '');
    s.textContent = it.priority + ' priority';
    return s;
  }
  function actionBtn(label, cls, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ag-btn ag-btn-sm ' + cls; b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }
  function renderQueue() {
    const counts = queueCounts(queue);
    el('queueStats').textContent = queue.length
      ? `${counts.all} total · ${counts.queued} queued · ${counts.active} active · ${counts.paused} paused · ${counts.done} done`
      : 'Your queue is empty so far.';
    const visible = filterQueue(queue, { status: filter, query: el('queueSearch').value });
    const list = el('queueList');
    list.innerHTML = '';
    for (const it of visible) {
      const card = document.createElement('div');
      card.className = 'ag-card ag-card-outlined q-item';
      const head = document.createElement('div'); head.className = 'q-head';
      const title = document.createElement('span'); title.className = 'q-title'; title.textContent = it.title;
      head.append(title, statusBadge(it));
      const urlEl = document.createElement('div'); urlEl.className = 'q-url ag-selectable'; urlEl.textContent = it.url;
      const meta = document.createElement('div'); meta.className = 'q-meta';
      const typeNames = { direct: 'Direct file', video: 'Video', magnet: 'Magnet', torrent: 'Torrent', gallery: 'Gallery', other: 'Other' };
      for (const t of [typeNames[it.type] || it.type, it.category, 'on: ' + it.device]) {
        const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral'; b.textContent = t; meta.appendChild(b);
      }
      meta.appendChild(priBadge(it));
      card.append(head, urlEl, meta);
      if (it.notes) {
        const n = document.createElement('p'); n.className = 'q-notes ag-body-s'; n.textContent = it.notes; card.appendChild(n);
      }
      const actions = document.createElement('div'); actions.className = 'q-actions';
      const up = actionBtn('↑', 'ag-btn-tonal icon-btn', () => { queue = moveItem(queue, it.id, -1); saveQueue(); renderQueue(); });
      up.setAttribute('aria-label', 'Move up');
      const down = actionBtn('↓', 'ag-btn-tonal icon-btn', () => { queue = moveItem(queue, it.id, 1); saveQueue(); renderQueue(); });
      down.setAttribute('aria-label', 'Move down');
      actions.append(up, down);
      const byId = (id) => queue.find(x => x.id === id);
      if (it.status === 'queued') {
        actions.appendChild(actionBtn('Mark active in MDM', 'ag-btn-tonal', () => { const x = byId(it.id); if (x) { x.status = 'active'; saveQueue(); renderQueue(); } }));
      } else if (it.status === 'active') {
        actions.appendChild(actionBtn('Pause', 'ag-btn-tonal', () => { const x = byId(it.id); if (x) { x.prevStatus = 'active'; x.status = 'paused'; saveQueue(); renderQueue(); } }));
        actions.appendChild(actionBtn('Mark done', '', () => { const x = byId(it.id); if (x) { x.status = 'done'; saveQueue(); renderQueue(); } }));
      } else if (it.status === 'paused') {
        actions.appendChild(actionBtn('Resume', 'ag-btn-tonal', () => { const x = byId(it.id); if (x) { x.status = x.prevStatus === 'active' ? 'active' : 'queued'; x.prevStatus = null; saveQueue(); renderQueue(); } }));
      } else if (it.status === 'done') {
        actions.appendChild(actionBtn('Re-queue', 'ag-btn-tonal', () => { const x = byId(it.id); if (x) { x.status = 'queued'; saveQueue(); renderQueue(); } }));
      }
      const spacer = document.createElement('span'); spacer.className = 'grow';
      const del = actionBtn('✕', 'ag-btn-danger icon-btn', async () => {
        const ok = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Remove from queue?', message: it.title, ok: 'Remove', destructive: true })
          : confirm('Remove from queue?');
        if (!ok) return;
        queue = queue.filter(x => x.id !== it.id); saveQueue(); renderQueue(); toast('Removed');
      });
      del.setAttribute('aria-label', 'Remove from queue');
      actions.append(spacer, del);
      card.appendChild(actions);
      list.appendChild(card);
    }
    el('queueEmpty').hidden = visible.length > 0;
    el('queueEmptyText').textContent = queue.length
      ? 'Nothing matches this filter/search.'
      : 'Add a link above to start your queue.';
  }
  renderQueue();

  el('copyQueueBtn').addEventListener('click', () => {
    if (!queue.length) { qMsg('Queue is empty — nothing to copy yet.'); return; }
    copyText(buildQueueMarkdown(queue));
  });
  el('shareQueueBtn').addEventListener('click', async () => {
    if (!queue.length) { qMsg('Queue is empty — nothing to share yet.'); return; }
    const text = buildQueueMarkdown(queue);
    if (AG?.device?.share) await AG.device.share({ title: 'Mister Download Manager queue', text });
    else copyText(text);
  });
  el('clearDoneBtn').addEventListener('click', async () => {
    const doneN = queue.filter(it => it.status === 'done').length;
    if (!doneN) { qMsg('No done items to clear.'); return; }
    const ok = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: `Clear ${doneN} done item${doneN === 1 ? '' : 's'}?`, message: 'Queued, active and paused items stay.', ok: 'Clear', destructive: true })
      : confirm(`Clear ${doneN} done items?`);
    if (!ok) return;
    queue = queue.filter(it => it.status !== 'done');
    saveQueue(); renderQueue(); toast('Done items cleared');
  });

  // --- features
  function renderFeatures() {
    const groups = filterFeatures(el('featSearch').value);
    const wrap = el('featList');
    wrap.innerHTML = '';
    let count = 0;
    for (const g of groups) {
      const card = document.createElement('div');
      card.className = 'ag-card ag-card-outlined f-card';
      const h = document.createElement('div'); h.className = 'ag-card-title'; h.textContent = g.group;
      card.appendChild(h);
      for (const [t, d] of g.items) {
        count++;
        const item = document.createElement('div'); item.className = 'f-item';
        const tt = document.createElement('div'); tt.className = 't'; tt.textContent = t;
        const dd = document.createElement('div'); dd.className = 'd'; dd.textContent = d;
        item.append(tt, dd);
        card.appendChild(item);
      }
      wrap.appendChild(card);
    }
    el('featEmpty').hidden = count > 0;
  }
  el('featSearch').addEventListener('input', renderFeatures);
  renderFeatures();

  // --- tabs
  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(p => { p.hidden = p.id !== `tab-${tab}`; });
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
      if (currentTab !== 'home') { showTab('home'); return true; }
      return false;
    });
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
