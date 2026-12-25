// AnyAPK Picker — browse GitHub releases and pick the right APK asset by
// architecture. Downloads open in the system browser; this app never
// installs anything. Last fetched release per repo is cached on-device.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const DEFAULT_SLUG = 'sam1am/anyapk';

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
export function classifyAsset(filename) {
  const n = String(filename || '').toLowerCase();
  if (n.includes('x86_64') || n.includes('x86-64') || n.includes('amd64')) return 'x86_64';
  if (n.includes('arm64')) return 'arm64-v8a';
  if (n.includes('armeabi') || n.includes('arm-v7') || n.includes('armv7')) return 'armeabi-v7a';
  if (n.includes('x86')) return 'x86';
  return 'universal'; // universal builds and anything unclassified
}
export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let x = v / 1024;
  let i = 0;
  while (x >= 1024 && i < units.length - 1) { x /= 1024; i++; }
  return x.toFixed(1) + ' ' + units[i];
}
export function normalizeRelease(j) {
  return {
    tag: j.tag_name || '',
    name: j.name || j.tag_name || '',
    publishedAt: j.published_at || '',
    prerelease: !!j.prerelease,
    body: String(j.body || '').slice(0, 8000),
    htmlUrl: j.html_url || '',
    assets: (j.assets || []).map(function (a) {
      return {
        name: a.name,
        size: a.size || 0,
        downloads: a.download_count || 0,
        contentType: a.content_type || '',
        url: a.browser_download_url || '',
        abi: classifyAsset(a.name),
      };
    }),
  };
}
export function filterAssets(assets, abi) {
  if (!abi || abi === 'all') return assets.slice();
  return assets.filter(function (a) { return a.abi === abi; });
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
  } catch (e) { toast('Copy failed — long-press the link to copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function init() {
  let currentSlug = storage.get('anyapk.currentSlug', DEFAULT_SLUG) || DEFAULT_SLUG;
  let cache = storage.get('anyapk.cache', {}) || {};
  let currentRelease = null;
  let abiFilter = 'all';

  function saveCache() { storage.set('anyapk.cache', cache); }
  function msg(text, ok) {
    const m = el('fetchMsg');
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
  }
  async function ensureNetwork() {
    if (!AG || !AG.permissions) return true;
    try {
      if (AG.permissions.query('network') === 'granted') return true;
      return (await AG.permissions.request('network')) === 'granted';
    } catch (e) { return false; }
  }

  function renderRelease() {
    const rel = currentRelease;
    el('releaseCard').hidden = !rel;
    el('assetsSection').hidden = !rel;
    if (!rel) return;
    el('relTag').textContent = rel.tag || '(no tag)';
    el('relName').textContent = rel.name && rel.name !== rel.tag ? rel.name : '';
    el('relMeta').textContent = [
      currentSlug,
      rel.publishedAt ? 'published ' + new Date(rel.publishedAt).toLocaleDateString() : '',
      rel.assets.length + ' assets',
    ].filter(Boolean).join(' · ');
    el('relPre').hidden = !rel.prerelease;
    el('relBody').textContent = rel.body || '(no release notes)';
    el('relBody').hidden = !rel.body;
    const openBtn = el('relOpenBtn');
    if (rel.htmlUrl) openBtn.href = rel.htmlUrl;
    renderAssets();
  }
  function renderAssets() {
    const wrap = el('assetList');
    wrap.innerHTML = '';
    const assets = currentRelease ? filterAssets(currentRelease.assets, abiFilter) : [];
    el('assetEmpty').hidden = assets.length > 0 || !currentRelease;
    el('assetStats').textContent = currentRelease
      ? 'Showing ' + assets.length + ' of ' + currentRelease.assets.length + ' assets'
      : '';
    for (const a of assets) wrap.appendChild(assetCard(a));
  }
  function assetCard(a) {
    const card = elem('div', 'ag-card ag-card-outlined asset-card');
    const name = elem('div', 'asset-name ag-selectable', a.name);
    const meta = elem('div', 'asset-meta');
    for (const t of [a.abi, formatBytes(a.size), a.downloads + ' downloads']) {
      meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', t));
    }
    const actions = elem('div', 'asset-actions');
    if (a.url) {
      const open = elem('a', 'ag-btn', 'Open download ↗');
      open.href = a.url;
      open.target = '_blank';
      open.rel = 'noopener';
      actions.appendChild(open);
    }
    const copy = elem('button', 'ag-btn ag-btn-tonal', 'Copy link');
    copy.type = 'button';
    copy.addEventListener('click', function () { if (a.url) copyText(a.url, 'Download link copied'); });
    actions.appendChild(copy);
    card.append(name, meta, actions);
    return card;
  }

  async function fetchRelease(slugStr, silent) {
    const parsed = parseSlug(slugStr);
    if (!parsed) { msg('Use owner/repo, e.g. sam1am/anyapk.', false); return null; }
    const slug = parsed.owner + '/' + parsed.name;
    const btn = el('fetchBtn');
    btn.disabled = true;
    const prevLabel = btn.textContent;
    btn.textContent = 'Fetching…';
    if (!silent) msg('Fetching latest release of ' + slug + '…', false);
    try {
      if (!(await ensureNetwork())) {
        msg('Network permission for api.github.com was not granted — allow it in the prompt or App info, then retry.', false);
        return null;
      }
      const res = await fetch('https://api.github.com/repos/' + encodeURIComponent(parsed.owner) + '/' + encodeURIComponent(parsed.name) + '/releases/latest', {
        headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'AnyAPKPicker/1.0' },
        credentials: 'omit',
      });
      if (res.status === 404) throw new Error('No latest release found for ' + slug + ' (404 — check the slug or the repo has no releases).');
      if (res.status === 403) throw new Error('GitHub API rate limit or forbidden (403) — wait a bit and retry; unauthenticated limits apply.');
      if (!res.ok) throw new Error('GitHub API HTTP ' + res.status);
      const rel = normalizeRelease(await res.json());
      currentSlug = slug;
      storage.set('anyapk.currentSlug', slug);
      el('slugInput').value = slug;
      cache[slug] = { release: rel, fetchedAt: Date.now() };
      saveCache();
      currentRelease = rel;
      el('cacheLine').textContent = 'Cached ' + new Date().toLocaleString() + ' · ' + slug + ' · opens downloads in your browser.';
      renderRelease();
      if (!silent) msg('Fetched ' + (rel.tag || 'latest') + ' — ' + rel.assets.length + ' assets.', true);
      toast('Release ' + (rel.tag || '') + ' loaded');
      return rel;
    } catch (e) {
      msg(e && e.name === 'NotAllowedError' ? 'Network permission denied for api.github.com.' : 'Fetch failed: ' + (e && e.message ? e.message : e), false);
      return null;
    } finally {
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  }

  el('fetchBtn').addEventListener('click', function () { fetchRelease(el('slugInput').value, false); });
  el('defaultBtn').addEventListener('click', function () {
    el('slugInput').value = DEFAULT_SLUG;
    fetchRelease(DEFAULT_SLUG, false);
  });
  el('abiChips').addEventListener('click', function (ev) {
    const btn = ev.target.closest('[data-abi]');
    if (!btn) return;
    abiFilter = btn.dataset.abi;
    document.querySelectorAll('#abiChips .ag-chip').forEach(function (c) {
      const on = c.dataset.abi === abiFilter;
      c.classList.toggle('is-selected', on);
      c.setAttribute('aria-pressed', String(on));
    });
    renderAssets();
  });
  el('relCopyBtn').addEventListener('click', function () {
    if (currentRelease && currentRelease.htmlUrl) copyText(currentRelease.htmlUrl, 'Release link copied');
  });

  globalThis.__anyapk = {
    state: function () {
      return {
        slug: currentSlug,
        tag: currentRelease ? currentRelease.tag : null,
        assets: currentRelease ? currentRelease.assets.length : 0,
        abiFilter,
        cached: Object.keys(cache),
      };
    },
    fetch: function (slug) { return fetchRelease(slug || currentSlug, false); },
  };

  el('slugInput').value = currentSlug;
  const cached = cache[currentSlug];
  if (cached && cached.release) {
    currentRelease = cached.release;
    el('cacheLine').textContent = 'Cached ' + new Date(cached.fetchedAt).toLocaleString() + ' · ' + currentSlug + ' · tap Fetch to refresh.';
    renderRelease();
  }
  // Auto-refresh in the background; failures keep the cached release visible.
  fetchRelease(currentSlug, true);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
