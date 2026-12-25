// OctoGit — offline GitHub-style workspace with optional live mode.
// Offline by default: seeded repos, local editor drafts, pins in AntiGem.storage.
// Live mode (Settings, off by default): read-only api.github.com fetches,
// optional token stored only on-device. This app never writes to GitHub.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

// ------------------------------------------------------------------- seeds
function seedFiles(pairs) {
  return pairs.map(function (p) { return { path: p[0], type: 'file', content: p[1] }; });
}
export const SEED_REPOS = [
  {
    id: 'erkamyaman/rust-anything', owner: 'erkamyaman', name: 'rust-anything', source: 'seed',
    desc: 'Check a Rust port against the program it replaces — record, diff and gate each slice.',
    stars: '16.9k', forks: '1.4k', lang: 'Rust', license: 'MIT', updated: 'Seeded snapshot 15 Dec 2026',
    files: seedFiles([
      ['README.md', ['# Rust Anything', '', 'Your coding agent writes Rust. Rust Anything records how the original behaves, replays the same inputs against the port and shows where the two differ.', '', 'Install: cargo install rust-anything, then rust-anything doctor and rust-anything analyze .', '', 'The loop: analyze, record, bridge, build, diff, gate, bench. Offline snapshot — enable Live mode for current data.'].join('\n')],
      ['docs/how-it-works.md', ['# How it works', '', '1. Record the original first (tests, golden files, sanitized requests).', '2. Move one slice at a time; keep both versions running.', '3. Make the interface explicit (bindings, C ABI or shared schema).', '4. diff compares the port with the recording; gate adds held-out inputs.'].join('\n')],
      ['src/main.rs', ['// Seeded placeholder content for the offline workspace.', '// Enable Live mode and fetch this repository to browse real files.', 'fn main() { println!("rust-anything workspace"); }'].join('\n')],
      ['Cargo.toml', ['[package]', 'name = "rust-anything"', 'version = "0.1.0"', 'edition = "2021"', '', '# Seeded offline snapshot — not the real manifest.'].join('\n')],
    ]),
    readme: 'Check a Rust port against the program it replaces. Offline snapshot: install with cargo install rust-anything; run doctor, analyze, then record / bridge / build / diff / gate per slice. Languages verified include TypeScript/JavaScript, Python, Go, Ruby, Java, C, C#, PHP.',
    releases: [{ tag: 'Latest', name: 'See GitHub releases', date: 'Snapshot 15 Dec 2026', notes: 'Offline workspace entry. Enable Live mode and fetch this repo for current releases.' }],
  },
  {
    id: 'anefzaoui/misterdownloadmanager', owner: 'anefzaoui', name: 'misterdownloadmanager', source: 'seed',
    desc: 'Clean-room download manager in pure Rust for Windows, Mac, Linux and Android. Free forever, GPL-3.0.',
    stars: '24.8k', forks: '2.1k', lang: 'Rust', license: 'GPL-3.0', updated: 'Seeded snapshot 15 Dec 2026',
    files: seedFiles([
      ['README.md', ['# Mister Download Manager', '', 'Downloads faster than IDM. Free, forever.', '', 'Windows 10/11, Linux distros, macOS 11+, Android APK (Google Play soon), Windows 7 SP1 builds.', 'Torrents fully supported: magnet links, .torrent files, seeding. 87 languages, no ads, no trial, no sign-up.', '', 'Offline snapshot — enable Live mode for current releases and files.'].join('\n')],
      ['docs/getting-started.md', ['# Getting started (summary)', '', '1. Pick the right file for your OS/architecture (setup vs portable on Windows).', '2. Install the browser extension so MDM catches downloads.', '3. Add a link, magnet or torrent file; pick files and priorities.', '4. Optional: queues + scheduler for overnight downloads.'].join('\n')],
    ]),
    readme: 'Mister Download Manager: the ultimate open-source, clean-room download manager written from scratch in pure Rust. 5x faster on a 1 GB local test (1 s vs 5.5 s), 87 languages, torrents fully supported.',
    releases: [{ tag: '0.6.0 (noted)', name: 'Android APKs and ARM64/32-bit builds', date: 'Per README snapshot', notes: 'From the README: per-processor Android APKs from 0.6.0, universal APK for Android 8.0+, ARM64 Linux builds. Check GitHub releases for the current version.' }],
  },
  {
    id: 'connectbot/connectbot', owner: 'connectbot', name: 'connectbot', source: 'seed',
    desc: 'ConnectBot is the first SSH client for Android — secure shell, telnet and local terminal.',
    stars: '3.7k', forks: '775', lang: 'Java / Kotlin', license: 'Apache-2.0', updated: 'Seeded snapshot 15 Dec 2026',
    files: seedFiles([
      ['README.md', ['# ConnectBot', '', 'A Secure Shell client for Android that lets you connect to remote servers over a cryptographically secure link.', '', 'Post-quantum: hybrid ML-KEM-768/X25519 or SNTRUP761/X25519 key exchange. Version 1.12 adds ML-DSA-44/Ed25519 host and client keys on compatible devices and servers.', '', 'Install via Google Play (easiest) or GitHub releases: google build (Play Services crypto) vs oss build (bundled crypto provider).'].join('\n')],
      ['docs/post-quantum.md', ['# Post-quantum SSH in ConnectBot', '', 'Open Connection info to check the negotiated key exchange and server host key separately.', 'Offline snapshot — enable Live mode for current files.'].join('\n')],
    ]),
    readme: 'ConnectBot is the first SSH client for Android. Supports hybrid ML-KEM-768/X25519 or SNTRUP761/X25519; v1.12 adds ML-DSA-44/Ed25519 authentication keys on compatible devices and servers.',
    releases: [{ tag: '1.12 (noted)', name: 'ML-DSA-44/Ed25519 keys', date: 'Per README snapshot', notes: 'Version 1.12 adds ML-DSA host/client authentication keys on compatible devices and servers.' }],
  },
  {
    id: 'bilbywilby/Keystone_Health', owner: 'bilbywilby', name: 'Keystone_Health', source: 'seed',
    desc: 'Local workspace snapshot: Keystone Health forensic audit + dispute packets (also a real GitHub repo).',
    stars: 'local', forks: '—', lang: 'Mixed', license: 'See repo', updated: 'Local snapshot 15 Dec 2026',
    files: seedFiles([
      ['README.md', ['# Keystone_Health (workspace snapshot)', '', 'Keystone Health forensic audit work: dispute packets, evidence records, release pipeline and F-Droid metadata.', 'This entry is a local snapshot bundled with the workspace. Enable Live mode and fetch bilbywilby/Keystone_Health for the real files.'].join('\n')],
      ['schema/dispute_packet.schema.json', ['{', '  "title": "Keystone Dispute Packet (envelope)",', '  "required": ["packet_type", "schema_version", "packet_spec_version"],', '  "packet_spec_version": { "enum": ["1"] }', '}', '', '(Excerpt of the real schema in the local Keystone_Health repo.)'].join('\n')],
    ]),
    readme: 'Keystone Health workspace snapshot: forensic audit engine, dispute packets (PacketViewerActivity compatible), evidence records and release pipeline. Enable Live mode to fetch the real repository.',
    releases: [{ tag: 'local', name: 'Local workspace snapshot', date: '15 Dec 2026', notes: 'No release data in the offline snapshot. Enable Live mode and fetch the repo for releases.' }],
  },
];

// ------------------------------------------------------------- pure helpers
export function repoKeyOf(owner, name) { return String(owner || '').toLowerCase() + '/' + String(name || '').toLowerCase(); }
export function formatCount(n) {
  const v = Number(n) || 0;
  if (v >= 1000) return (Math.round(v / 100) / 10).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(v);
}
export function parseSlug(input) {
  let s = String(input || '').trim();
  if (!s) return null;
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '').replace(/\/$/, '').replace(/\.git$/, '');
  const parts = s.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const seg = /^[A-Za-z0-9_.-]+$/;
  if (!seg.test(parts[0]) || !seg.test(parts[1]) || parts[0] === '.' || parts[1] === '.') return null;
  return { owner: parts[0], name: parts[1] };
}
export function normalizeRepo(j) {
  return {
    id: repoKeyOf(j.owner && j.owner.login, j.name), owner: j.owner && j.owner.login, name: j.name, source: 'live',
    desc: j.description || '', stars: formatCount(j.stargazers_count), forks: formatCount(j.forks_count),
    lang: j.language || '—', license: (j.license && j.license.spdx_id) || '—', updated: 'Live (GitHub API)',
    files: [], readme: '', releases: [],
  };
}
export function normalizeContents(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map(function (f) { return { path: f.path, type: f.type === 'dir' ? 'dir' : 'file', size: f.size }; });
}
export function decodeBase64Utf8(b64) {
  const bin = atob(String(b64 || '').replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
export function buildHeaders(token) {
  const h = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const t = String(token || '').trim();
  if (t) h.Authorization = 'Bearer ' + t;
  return h;
}
export function validateTokenInput(t) {
  const v = String(t || '').trim();
  if (!v) return null;
  if (/\s/.test(v)) return 'Token must not contain spaces.';
  if (v.length < 10) return 'That does not look like a GitHub token (too short). Leave empty for public API mode.';
  return null;
}
export function draftKey(repoKey, path) { return repoKey + '::' + path; }
export function mergeLibrary(seeded, cache) {
  const map = new Map();
  for (const r of seeded) map.set(r.id, r);
  for (const key of Object.keys(cache || {})) {
    const c = cache[key];
    if (!c || !c.repo) continue;
    const prev = map.get(key);
    map.set(key, { ...(prev || {}), ...c.repo, files: (c.files && c.files.length ? c.files : (prev && prev.files) || []), readme: c.readme || (prev && prev.readme) || '', releases: (c.releases && c.releases.length ? c.releases : (prev && prev.releases) || []), source: prev && prev.source === 'seed' && c.repo.source === 'live' ? 'live' : c.repo.source });
  }
  return [...map.values()];
}
export function sortWithPins(repos, pins) {
  return repos.slice().sort(function (a, b) {
    const pa = pins[a.id] ? 0 : 1, pb = pins[b.id] ? 0 : 1;
    return pa - pb || a.id.localeCompare(b.id);
  });
}

// ---------------------------------------------------------------- live fetch
async function ghFetch(path, token, accept) {
  const headers = buildHeaders(token);
  if (accept) headers.Accept = accept;
  const res = await fetch('https://api.github.com' + path, { headers: headers, credentials: 'omit' });
  if (!res.ok) throw new Error('GitHub API ' + res.status + ' for ' + path);
  return res;
}
async function fetchLiveRepo(owner, name, token) {
  const base = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(name);
  const repoRes = await ghFetch(base, token);
  const repo = normalizeRepo(await repoRes.json());
  let files = [];
  try { files = normalizeContents(await (await ghFetch(base + '/contents', token)).json()); } catch (e) { files = []; }
  let readme = '';
  try { readme = await (await ghFetch(base + '/readme', token, 'application/vnd.github.raw+json')).text(); } catch (e) { readme = ''; }
  let releases = [];
  try {
    const rel = await (await ghFetch(base + '/releases?per_page=10', token)).json();
    releases = (Array.isArray(rel) ? rel : []).map(function (r) { return { tag: r.tag_name || '', name: r.name || r.tag_name || '', date: String(r.published_at || '').slice(0, 10), notes: String(r.body || '').slice(0, 600) }; });
  } catch (e) { releases = []; }
  return { repo: repo, files: files, readme: readme, releases: releases, fetchedAt: Date.now() };
}
async function fetchLiveFileText(owner, name, path, token) {
  const url = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(name) + '/contents/' + String(path).split('/').map(encodeURIComponent).join('/');
  const res = await ghFetch(url, token, 'application/vnd.github.raw+json');
  return await res.text();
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
  } catch (e) { toast('Copy failed — select the text to copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function init() {
  let settings = Object.assign({ live: false, token: '' }, storage.get('octo.settings', {}) || {});
  let pins = storage.get('octo.pins', {}) || {};
  let drafts = storage.get('octo.drafts', {}) || {};
  let liveCache = storage.get('octo.liveCache', {}) || {};
  let lastSearch = storage.get('octo.lastSearch', null);
  let selectedKey = SEED_REPOS[0].id;
  let detailTab = 'files';
  let editorRepoKey = SEED_REPOS[0].id;
  let editorPath = 'README.md';
  let editorOriginal = '';
  let currentTab = 'explore';

  function saveSettings() { storage.set('octo.settings', settings); }
  function savePins() { storage.set('octo.pins', pins); }
  function saveDrafts() { storage.set('octo.drafts', drafts); }
  function saveCache() { storage.set('octo.liveCache', liveCache); }
  function library() { return sortWithPins(mergeLibrary(SEED_REPOS, liveCache), pins); }
  function getRepo(key) { return mergeLibrary(SEED_REPOS, liveCache).find(function (r) { return r.id === key; }) || null; }
  function token() { return String(settings.token || '').trim(); }

  async function ensureNetwork() {
    if (!AG || !AG.permissions) return true;
    try {
      const q = AG.permissions.query ? AG.permissions.query('network') : 'prompt';
      if (q === 'granted') return true;
      const st = await AG.permissions.request('network');
      return st === 'granted';
    } catch (e) { return false; }
  }

  function repoCard(r, opts) {
    opts = opts || {};
    const card = elem('div', 'ag-card ag-card-outlined repo-card');
    const head = elem('div', 'repo-head');
    const title = elem('span', 'repo-title', r.owner + '/' + r.name);
    const pin = elem('button', 'ag-btn ag-btn-tonal pin-btn' + (pins[r.id] ? ' is-pinned' : ''), pins[r.id] ? '★' : '☆');
    pin.type = 'button';
    pin.setAttribute('aria-label', (pins[r.id] ? 'Unpin ' : 'Pin ') + r.id);
    pin.addEventListener('click', function () {
      if (pins[r.id]) delete pins[r.id]; else pins[r.id] = true;
      savePins(); AG && AG.device && AG.device.haptic && AG.device.haptic('light');
      renderExplore(); renderRepos();
    });
    head.append(title, pin);
    const desc = elem('p', 'ag-body-s repo-desc', r.desc || 'No description.');
    const meta = elem('div', 'repo-meta');
    for (const t of ['★ ' + r.stars, '⑂ ' + r.forks, r.lang, r.license, r.source === 'live' ? 'live' : 'offline seed']) {
      meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', t));
    }
    const actions = elem('div', 'repo-actions');
    const view = elem('button', 'ag-btn ag-btn-tonal', opts.viewLabel || 'Open');
    view.type = 'button';
    view.addEventListener('click', function () { selectRepo(r.id, true); });
    actions.appendChild(view);
    card.append(head, desc, meta, actions);
    return card;
  }
  function renderExplore() {
    const wrap = el('exploreList');
    wrap.innerHTML = '';
    for (const r of sortWithPins(SEED_REPOS, pins)) wrap.appendChild(repoCard(r, {}));
    el('modeLine').textContent = settings.live
      ? 'Live mode ON — Explore search and repo details fetch api.github.com; everything else also works offline from cache.'
      : 'Offline workspace. Enable Live GitHub mode in Settings for real GitHub data.';
    const lr = el('liveResults');
    lr.innerHTML = '';
    if (lastSearch && Array.isArray(lastSearch.results) && lastSearch.results.length) {
      const cap = elem('p', 'ag-caption ag-muted', 'Last live search: ' + lastSearch.q + ' (' + new Date(lastSearch.at).toLocaleString() + ')');
      lr.appendChild(cap);
      for (const r of lastSearch.results) lr.appendChild(repoCard(r, { viewLabel: 'Fetch' }));
    }
  }
  function renderRepos() {
    const wrap = el('repoList');
    wrap.innerHTML = '';
    for (const r of library()) wrap.appendChild(repoCard(r, {}));
    renderDetail();
  }
  function renderDetail() {
    const r = getRepo(selectedKey);
    const wrap = el('detailWrap');
    if (!r) { wrap.hidden = true; return; }
    wrap.hidden = false;
    el('detailTitle').textContent = r.owner + '/' + r.name;
    el('detailMeta').textContent = [r.desc, '★ ' + r.stars, '⑂ ' + r.forks, r.lang, r.license, r.updated].filter(Boolean).join(' · ');
    document.querySelectorAll('[data-dtab]').forEach(function (b) {
      const on = b.dataset.dtab === detailTab;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-pressed', String(on));
    });
    el('detailFiles').hidden = detailTab !== 'files';
    el('detailReadme').hidden = detailTab !== 'readme';
    el('detailReleases').hidden = detailTab !== 'releases';
    const fw = el('detailFiles'); fw.innerHTML = '';
    if (!r.files || !r.files.length) fw.appendChild(elem('p', 'ag-muted', 'No file list cached yet. Tap Live (or Fetch) to load it from GitHub.'));
    for (const f of r.files || []) {
      const b = elem('button', 'file-row', f.path);
      b.type = 'button';
      const t = elem('span', 'ftype', f.type === 'dir' ? 'dir' : (f.size ? f.size + ' B' : 'file'));
      b.appendChild(t);
      b.addEventListener('click', function () { openInEditor(r.id, f.path); });
      fw.appendChild(b);
    }
    el('detailReadme').textContent = r.readme || 'No README loaded yet. Enable Live mode and tap Live to fetch it.';
    const rw = el('detailReleases'); rw.innerHTML = '';
    if (!r.releases || !r.releases.length) rw.appendChild(elem('p', 'ag-muted', 'No releases loaded yet.'));
    for (const rel of r.releases || []) {
      const d = elem('div', 'rel-item');
      const t = elem('div', 'rt', (rel.tag ? rel.tag + ' — ' : '') + (rel.name || ''));
      const dt = elem('div', 'ag-caption ag-muted', rel.date || '');
      const n = elem('p', 'ag-body-s', rel.notes || '');
      d.append(t, dt, n); rw.appendChild(d);
    }
  }
  document.querySelectorAll('[data-dtab]').forEach(function (b) {
    b.addEventListener('click', function () { detailTab = b.dataset.dtab; renderDetail(); });
  });

  async function selectRepo(key, goRepos) {
    selectedKey = key;
    const r = getRepo(key);
    if (r && !liveCache[key] && r.source === 'live') { await refreshLive(key, true); }
    renderRepos();
    if (goRepos) showTab('repos');
  }
  async function refreshLive(key, silent) {
    const r = getRepo(key) || parseSlug(key);
    if (!r) return;
    const owner = r.owner, name = r.name;
    if (!settings.live) { if (!silent) toast('Turn on Live mode in Settings first'); return; }
    if (!(await ensureNetwork())) { if (!silent) toast('Network permission needed for live GitHub'); return; }
    try {
      const data = await fetchLiveRepo(owner, name, token());
      liveCache[data.repo.id] = data; saveCache();
      selectedKey = data.repo.id;
      renderExplore(); renderRepos(); syncEditorRepos();
      if (!silent) toast('Live data fetched and cached');
    } catch (e) {
      if (!silent) toast(e && e.name === 'NotAllowedError' ? 'Network permission denied' : 'Live fetch failed: ' + (e && e.message ? e.message : e));
    }
  }
  el('refreshLiveBtn').addEventListener('click', function () { refreshLive(selectedKey, false); });

  el('liveSearchBtn').addEventListener('click', async function () {
    const msg = el('liveSearchMsg'); msg.classList.remove('ok');
    const q = el('liveSearchInput').value.trim();
    if (!q) { msg.textContent = 'Type a search term first.'; return; }
    if (!settings.live) { msg.textContent = 'Live GitHub mode is off — turn it on in Settings to search GitHub. The seeded workspace below works offline.'; return; }
    if (!(await ensureNetwork())) { msg.textContent = 'Network permission for api.github.com is needed to search live.'; return; }
    msg.textContent = 'Searching GitHub…';
    try {
      const res = await ghFetch('/search/repositories?q=' + encodeURIComponent(q) + '&sort=stars&order=desc&per_page=20', token());
      const j = await res.json();
      const results = (j.items || []).map(normalizeRepo);
      lastSearch = { q: q, results: results, at: Date.now() };
      storage.set('octo.lastSearch', lastSearch);
      msg.textContent = results.length ? results.length + ' repositories (cached for offline revisits).' : 'No repositories matched.';
      msg.classList.add('ok');
      renderExplore();
    } catch (e) {
      msg.textContent = e && e.name === 'NotAllowedError' ? 'Network permission denied for api.github.com.' : 'Live search failed: ' + (e && e.message ? e.message : e);
    }
  });
  el('openSlugBtn').addEventListener('click', async function () {
    const msg = el('slugMsg'); msg.classList.remove('ok');
    const parsed = parseSlug(el('slugInput').value);
    if (!parsed) { msg.textContent = 'Use owner/repo, e.g. torvalds/linux.'; return; }
    if (!settings.live) { msg.textContent = 'Live mode is off — turn it on in Settings to fetch repositories.'; return; }
    selectedKey = repoKeyOf(parsed.owner, parsed.name);
    await refreshLive(selectedKey, false);
    if (liveCache[selectedKey]) { msg.textContent = 'Fetched and cached ' + selectedKey + '.'; msg.classList.add('ok'); }
  });

  function syncEditorRepos() {
    const sel = el('edRepo');
    const cur = sel.value;
    sel.innerHTML = '';
    for (const r of library()) {
      const o = elem('option', null, r.id); o.value = r.id; sel.appendChild(o);
    }
    sel.value = getRepo(editorRepoKey) ? editorRepoKey : (library()[0] && library()[0].id);
    if (cur && getRepo(cur) && sel.value === cur) editorRepoKey = cur;
    syncEditorFiles();
  }
  function currentFiles() { const r = getRepo(editorRepoKey); return r && r.files ? r.files : []; }
  function syncEditorFiles() {
    const sel = el('edFile');
    const cur = sel.value;
    sel.innerHTML = '';
    const files = currentFiles().filter(function (f) { return f.type !== 'dir'; });
    for (const f of files) { const o = elem('option', null, f.path); o.value = f.path; sel.appendChild(o); }
    if (cur && files.some(function (f) { return f.path === cur; })) sel.value = cur;
    else if (editorPath && files.some(function (f) { return f.path === editorPath; })) sel.value = editorPath;
    loadEditorFile(sel.value || (files[0] && files[0].path) || 'README.md', true);
  }
  async function loadEditorFile(path, keepDraft) {
    if (!path) return;
    editorPath = path;
    const key = draftKey(editorRepoKey, path);
    const r = getRepo(editorRepoKey);
    const entry = currentFiles().find(function (f) { return f.path === path; });
    let original = entry && entry.content ? entry.content : '';
    if (!original && r && settings.live && r.owner && r.name) {
      if (await ensureNetwork()) {
        try { original = await fetchLiveFileText(r.owner, r.name, path, token()); } catch (e) { original = ''; }
      }
    }
    editorOriginal = original;
    el('edText').value = key in drafts ? drafts[key] : original;
    el('edPathLabel').textContent = editorRepoKey + ' · ' + path;
    updateDirty();
  }
  function updateDirty() {
    const key = draftKey(editorRepoKey, editorPath);
    const cur = el('edText').value;
    const saved = key in drafts ? drafts[key] : editorOriginal;
    el('edDirty').hidden = cur === saved;
  }
  el('edText').addEventListener('input', updateDirty);
  el('edRepo').addEventListener('change', function () { editorRepoKey = el('edRepo').value; editorPath = 'README.md'; syncEditorFiles(); });
  el('edFile').addEventListener('change', function () { loadEditorFile(el('edFile').value, true); });
  function openInEditor(repoKey, path) {
    editorRepoKey = repoKey; editorPath = path;
    syncEditorRepos();
    showTab('editor');
  }
  el('saveDraftBtn').addEventListener('click', function () {
    drafts[draftKey(editorRepoKey, editorPath)] = el('edText').value;
    saveDrafts(); updateDirty(); renderDrafts();
    toast('Draft saved on-device');
  });
  el('copyDraftBtn').addEventListener('click', function () { copyText(el('edText').value, 'Draft copied — paste it into GitHub to commit'); });
  el('revertDraftBtn').addEventListener('click', function () {
    el('edText').value = editorOriginal; updateDirty(); toast('Reverted to repository version');
  });
  el('importFile').addEventListener('change', async function () {
    const f = el('importFile').files && el('importFile').files[0];
    if (!f) return;
    try {
      const text = await f.text();
      editorPath = f.name; editorOriginal = '';
      el('edText').value = text;
      el('edPathLabel').textContent = editorRepoKey + ' · ' + f.name + ' (imported)';
      updateDirty();
      toast('Imported ' + f.name + ' into the editor');
    } catch (e) { toast('Import failed: ' + (e && e.message ? e.message : e)); }
    el('importFile').value = '';
  });
  function renderDrafts() {
    const wrap = el('draftList'); wrap.innerHTML = '';
    const keys = Object.keys(drafts).sort();
    el('draftEmpty').hidden = keys.length > 0;
    for (const k of keys) {
      const idx = k.lastIndexOf('::');
      const rk = k.slice(0, idx), path = k.slice(idx + 2);
      const card = elem('div', 'ag-card ag-card-outlined draft-item');
      const head = elem('div', 'draft-head');
      const t = elem('span', 'draft-title', rk + ' · ' + path);
      const badge = elem('span', 'ag-badge ag-badge-neutral', String(drafts[k]).length + ' chars');
      head.append(t, badge);
      const actions = elem('div', 'draft-actions');
      const load = elem('button', 'ag-btn ag-btn-tonal', 'Load');
      load.type = 'button';
      load.addEventListener('click', function () { editorRepoKey = rk; editorPath = path; syncEditorRepos(); showTab('editor'); });
      const del = elem('button', 'ag-btn ag-btn-danger', 'Delete');
      del.type = 'button';
      del.addEventListener('click', async function () {
        const ok = AG && AG.ui && AG.ui.confirm ? await AG.ui.confirm({ title: 'Delete this draft?', message: k, ok: 'Delete', destructive: true }) : confirm('Delete this draft?');
        if (!ok) return;
        delete drafts[k]; saveDrafts(); renderDrafts();
        if (draftKey(editorRepoKey, editorPath) === k) loadEditorFile(editorPath, true);
      });
      actions.append(load, del);
      card.append(head, actions);
      wrap.appendChild(card);
    }
  }

  function renderSettings() {
    el('liveSwitch').checked = !!settings.live;
    el('tokenStatus').textContent = settings.token
      ? 'Token saved on-device (' + String(settings.token).length + ' chars). Used only for api.github.com requests in Live mode.'
      : 'No token saved — public API mode.';
  }
  el('liveSwitch').addEventListener('change', async function () {
    const want = el('liveSwitch').checked;
    if (want && AG && AG.permissions) {
      let granted = false;
      try { granted = AG.permissions.query('network') === 'granted' || (await AG.permissions.request('network')) === 'granted'; } catch (e) { granted = false; }
      if (!granted) {
        el('liveSwitch').checked = false;
        settings.live = false; saveSettings(); renderExplore();
        el('settingsMsg').textContent = 'Network permission for api.github.com was not granted — staying offline. You can allow it in App info.';
        el('settingsMsg').classList.remove('ok');
        return;
      }
    }
    settings.live = want; saveSettings(); renderExplore();
    el('settingsMsg').textContent = want ? 'Live mode on. Search and Fetch now use api.github.com; results cache on-device.' : 'Live mode off. Fully offline workspace.';
    el('settingsMsg').classList.add('ok');
  });
  el('saveTokenBtn').addEventListener('click', function () {
    const v = el('tokenInput').value;
    const err = validateTokenInput(v);
    const msg = el('settingsMsg');
    if (err) { msg.textContent = err; msg.classList.remove('ok'); return; }
    settings.token = String(v || '').trim();
    saveSettings();
    el('tokenInput').value = '';
    renderSettings();
    msg.textContent = settings.token ? 'Token saved on-device. It is sent only to api.github.com in Live mode.' : 'Token cleared — public API mode.';
    msg.classList.add('ok');
  });
  el('clearTokenBtn').addEventListener('click', function () {
    settings.token = ''; saveSettings(); el('tokenInput').value = ''; renderSettings();
    el('settingsMsg').textContent = 'Token cleared.'; el('settingsMsg').classList.add('ok');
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
      if (currentTab !== 'explore') { showTab('explore'); return true; }
      return false;
    });
  }

  renderSettings();
  renderExplore();
  renderRepos();
  syncEditorRepos();
  renderDrafts();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
