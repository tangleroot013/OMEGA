// adminForge Deck — companion for adminforge.de inspired by the adminForge
// Android app (de.adminforge.app: StatusPoller/NewsPoller, ServiceCatalog,
// DNSForge setup, notifications). Live status from status.adminforge.de
// (same status-page + heartbeat API the original polls) and news from
// adminforge.de/feed. Network permission is limited to those two hosts.
// Fetch failures fall back to the last good snapshot or a clearly labeled
// sample — never silent fake-live data. Service catalog from the app's
// shipped service URLs.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const STATUS_URL = 'https://status.adminforge.de/api/status-page/adminforge';
export const HEARTBEAT_URL = 'https://status.adminforge.de/api/status-page/heartbeat/adminforge';
export const FEED_URL = 'https://adminforge.de/feed';

export const SERVICES = [
  { name: 'DNSForge', url: 'https://dnsforge.de', cat: 'DNS & Network', desc: 'Filtering DNS — blank / clean / hard variants (see Guide).' },
  { name: 'Status', url: 'https://status.adminforge.de', cat: 'DNS & Network', desc: 'Live service status page behind this deck\u2019s Status tab.' },
  { name: 'NTP', url: 'https://adminforge.de/services/ntp/', cat: 'DNS & Network', desc: 'Network Time Protocol service page.' },
  { name: 'STUN server', url: 'https://adminforge.de/services/stun-server/', cat: 'DNS & Network', desc: 'STUN server for WebRTC/VoIP NAT traversal.' },
  { name: 'MollySocket', url: 'https://adminforge.de/services/mollysocket/', cat: 'DNS & Network', desc: 'UnifiedPush gateway for Android messenger push (Signal/Molly).' },
  { name: 'Send', url: 'https://send.adminforge.de', cat: 'Files & Sharing', desc: 'Encrypted file sharing (Send-style uploads).' },
  { name: 'Upload', url: 'https://upload.adminforge.de', cat: 'Files & Sharing', desc: 'File upload / share links.' },
  { name: 'Share', url: 'https://share.adminforge.de', cat: 'Files & Sharing', desc: 'Share links and drops.' },
  { name: 'Dropfile', url: 'https://dropfile.at', cat: 'Files & Sharing', desc: 'Quick file drop/sharing (partner service linked by adminForge).' },
  { name: 'NowTransfer', url: 'https://nowtransfer.de', cat: 'Files & Sharing', desc: 'Ad-hoc file transfer (partner service linked by adminForge).' },
  { name: 'PDF tools', url: 'https://pdf.adminforge.de', cat: 'Files & Sharing', desc: 'PDF utilities hosted by adminForge.' },
  { name: 'QR codes', url: 'https://qr.adminforge.de', cat: 'Files & Sharing', desc: 'QR code generator.' },
  { name: 'Translate', url: 'https://translate.adminforge.de', cat: 'Translate & Text', desc: 'LibreTranslate instance.' },
  { name: 'Lingva', url: 'https://lingva.adminforge.de', cat: 'Translate & Text', desc: 'Lingva Translate frontend.' },
  { name: 'Mozhi', url: 'https://mozhi.adminforge.de', cat: 'Translate & Text', desc: 'Mozhi translation frontend.' },
  { name: 'LanguageTool', url: 'https://adminforge.de/services/languagetool/', cat: 'Translate & Text', desc: 'Grammar/style checking service page.' },
  { name: 'Notebin', url: 'https://notebin.de', cat: 'Translate & Text', desc: 'Pastebin-style text notes.' },
  { name: 'Sign', url: 'https://sign.adminforge.de', cat: 'Translate & Text', desc: 'Document signing service.' },
  { name: 'Password sharing', url: 'https://pwpush.adminforge.de', cat: 'Translate & Text', desc: 'Push-style one-time secret sharing (see pwpush upstream).' },
  { name: 'Linkding', url: 'https://linkding.adminforge.de', cat: 'Bookmarks & Links', desc: 'Linkding bookmark manager.' },
  { name: 'Links', url: 'https://links.adminforge.de', cat: 'Bookmarks & Links', desc: 'Curated adminForge link collection.' },
  { name: 'Bag', url: 'https://bag.adminforge.de', cat: 'Bookmarks & Links', desc: 'Save-to-pocket style bookmarklet service.' },
  { name: 'Community', url: 'https://community.adminforge.de', cat: 'Misc', desc: 'adminForge community forum.' },
  { name: 'My adminForge', url: 'https://my.adminforge.de', cat: 'Misc', desc: 'Account portal.' },
  { name: 'Sync', url: 'https://sync.adminforge.de', cat: 'Misc', desc: 'Sync service front door.' },
  { name: 'KanOA', url: 'https://kanoa.de', cat: 'Misc', desc: 'Partner share service linked from the app.' },
];
export const SAMPLE_SNAPSHOT = {
  sample: true,
  fetchedAt: null,
  monitors: [
    { id: 101, name: 'DNSForge (sample)', group: 'Sample — offline fallback', status: 1, msg: 'Sample heartbeat', time: null },
    { id: 102, name: 'MollySocket (sample)', group: 'Sample — offline fallback', status: 1, msg: 'Sample heartbeat', time: null },
    { id: 103, name: 'Send (sample)', group: 'Sample — offline fallback', status: 2, msg: 'Pending sample check', time: null },
  ],
};
export const SAMPLE_NEWS = [
  { title: 'Sample: feed unreachable right now', link: 'https://adminforge.de/feed', date: '', desc: 'This is a labeled sample item shown when the live feed cannot be fetched. Tap Refresh feed to try again.' },
];
export const DNS_VARIANTS = [
  { host: 'blank.dnsforge.de', note: 'Strictest blocking' },
  { host: 'clean.dnsforge.de', note: 'Balanced filtering' },
  { host: 'hard.dnsforge.de', note: 'Hard filtering variant' },
  { host: 'dnsforge.de', note: 'Setup guides + status' },
];

// ------------------------------------------------------------------- pure logic
export function statusLabel(code) {
  if (code === 1) return 'Up';
  if (code === 0) return 'Down';
  if (code === 2) return 'Pending';
  if (code === 3) return 'Maintenance';
  return 'Unknown';
}
export function statusClass(code) {
  if (code === 1) return 'up';
  if (code === 0) return 'down';
  if (code === 2) return 'pending';
  if (code === 3) return 'maint';
  return 'unknown';
}
export function parseStatusPage(jsonText) {
  const obj = JSON.parse(String(jsonText));
  const groups = (obj && obj.publicGroupList) || (obj && obj.data && obj.data.publicGroupList) || [];
  const byId = new Map();
  for (const g of Array.isArray(groups) ? groups : []) {
    for (const m of (g && g.monitorList) || []) {
      if (!m || typeof m !== 'object') continue;
      const id = m.id;
      if (id === undefined || id === null) continue;
      if (!byId.has(String(id))) byId.set(String(id), { id, name: String(m.name || ('Monitor ' + id)), group: String(g.name || 'Services'), status: null, msg: '', time: null });
    }
  }
  return [...byId.values()];
}
export function parseHeartbeat(jsonText) {
  const obj = JSON.parse(String(jsonText));
  const list = (obj && obj.heartbeatList) || {};
  const map = {};
  for (const [id, arr] of Object.entries(list)) {
    if (!Array.isArray(arr) || !arr.length) continue;
    const last = arr[arr.length - 1] || {};
    map[id] = {
      status: typeof last.status === 'number' ? last.status : null,
      msg: String(last.msg || ''),
      time: last.time ? String(last.time) : null,
    };
  }
  return map;
}
export function attachHeartbeat(monitors, hbMap) {
  return (monitors || []).map(m => {
    const hb = hbMap ? hbMap[String(m.id)] : null;
    return { ...m, status: hb ? hb.status : null, msg: hb ? hb.msg : '', time: hb ? hb.time : null };
  });
}
export function overallStatus(monitors) {
  const list = monitors || [];
  if (!list.length) return 'Unknown';
  const up = list.filter(m => m.status === 1).length;
  const down = list.filter(m => m.status === 0).length;
  if (down > 0 && up > 0) return 'Partial outage';
  if (down > 0) return 'Outage';
  if (up > 0) return 'All operational';
  return 'Unknown';
}
function decodeEntities(s) {
  return String(s ?? '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}
function tagText(block, tag) {
  const m = new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>', 'i').exec(block);
  return m ? decodeEntities(m[1].trim()) : '';
}
function stripTags(html) {
  return decodeEntities(String(html ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
export function parseRssItems(xml) {
  const text = String(xml ?? '');
  const items = [];
  for (const m of text.matchAll(/<item[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = m[1];
    const title = tagText(block, 'title');
    if (!title) continue;
    items.push({
      title,
      link: tagText(block, 'link'),
      date: tagText(block, 'pubDate'),
      desc: stripTags(tagText(block, 'description')).slice(0, 300),
    });
  }
  return items;
}
export function searchServices(list, query, cat) {
  const q = String(query ?? '').trim().toLowerCase();
  return (list || []).filter(s => {
    if (cat && s.cat !== cat) return false;
    if (!q) return true;
    return (s.name + ' ' + s.url + ' ' + s.desc).toLowerCase().includes(q);
  });
}
export function formatAge(timeStr, nowMs) {
  if (!timeStr) return '';
  const t = Date.parse(String(timeStr).replace(' ', 'T'));
  if (!Number.isFinite(t)) return '';
  const diff = Math.max(0, (nowMs || Date.now()) - t);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  const hours = Math.floor(mins / 60);
  if (hours < 48) return hours + 'h ago';
  return Math.floor(hours / 24) + 'd ago';
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'ag-badge-neutral');
  b.textContent = text;
  return b;
}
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
async function fetchText(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' from ' + url);
  return await res.text();
}
async function openExternal(url) {
  try {
    if (AG?.device && typeof AG.device.openUrl === 'function') { await AG.device.openUrl(url); toast('Opening service…'); return; }
    if (AG?.device && typeof AG.device.open === 'function') { await AG.device.open(url); toast('Opening service…'); return; }
  } catch (e) { /* fall through to copy */ }
  await copyText(url, 'Service URL copied — paste in your browser');
}

function init() {
  let currentSnapshot = storage.get('afLastStatus', null) || cloneSample();
  let currentNews = storage.get('afLastNews', null);
  let newsLoadedOnce = false;
  let currentTab = 'status';
  function cloneSample() { return JSON.parse(JSON.stringify(SAMPLE_SNAPSHOT)); }

  function renderStatus(origin) {
    const snap = currentSnapshot;
    const monitors = (snap && snap.monitors) || [];
    const up = monitors.filter(m => m.status === 1).length;
    const down = monitors.filter(m => m.status === 0).length;
    el('statOverall').textContent = overallStatus(monitors);
    el('statMonitors').textContent = monitors.length || '—';
    el('statUpDown').textContent = monitors.length ? `${up} / ${down}` : '—';
    el('statFresh').textContent = snap && snap.sample ? 'Sample' : origin === 'live' ? 'Live' : origin === 'cached' ? 'Cached' : snap && snap.fetchedAt ? 'Saved' : '—';
    const wrap = el('statusList');
    wrap.innerHTML = '';
    const groups = new Map();
    for (const m of monitors) {
      const g = m.group || 'Services';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(m);
    }
    for (const [gname, list] of groups.entries()) {
      const h = document.createElement('div'); h.className = 'group-title'; h.textContent = gname;
      wrap.appendChild(h);
      for (const m of list) {
        const row = document.createElement('div'); row.className = 'mon-row';
        const dot = document.createElement('span'); dot.className = 'dot dot-' + statusClass(m.status);
        const txt = document.createElement('span'); txt.className = 'txt';
        const strong = document.createElement('b'); strong.textContent = m.name;
        const sub = document.createElement('span'); sub.className = 'sub';
        const age = formatAge(m.time, Date.now());
        sub.textContent = [m.msg, m.time, age].filter(Boolean).join(' · ');
        txt.append(strong, sub);
        const badge = document.createElement('span');
        badge.className = 'ag-badge ' + (m.status === 1 ? 'ag-badge-primary' : 'ag-badge-neutral');
        badge.textContent = statusLabel(m.status);
        row.append(dot, txt, badge);
        wrap.appendChild(row);
      }
    }
    el('statusEmpty').hidden = monitors.length > 0;
  }

  async function loadStatus() {
    const msg = el('statusMsg');
    msg.textContent = 'Fetching live status…';
    msg.classList.remove('ok');
    try {
      const [pageText, hbText] = await Promise.all([fetchText(STATUS_URL), fetchText(HEARTBEAT_URL)]);
      const monitors = attachHeartbeat(parseStatusPage(pageText), parseHeartbeat(hbText));
      if (!monitors.length) throw new Error('Status page returned no monitors.');
      currentSnapshot = { monitors, fetchedAt: new Date().toISOString(), sample: false };
      storage.set('afLastStatus', currentSnapshot);
      renderStatus('live');
      msg.textContent = `Live status fetched ${String(currentSnapshot.fetchedAt).slice(11, 19).replace('T', ' ')} UTC — ${monitors.length} monitors.`;
      msg.classList.add('ok');
      AG?.device?.haptic?.('success');
    } catch (e) {
      const cached = storage.get('afLastStatus', null);
      if (cached && cached.monitors && cached.monitors.length) {
        currentSnapshot = cached;
        renderStatus('cached');
        msg.textContent = `Live fetch failed (${e.message}). Showing last saved snapshot from ${String(cached.fetchedAt || '').slice(0, 19).replace('T', ' ')}.`;
      } else {
        currentSnapshot = cloneSample();
        renderStatus('sample');
        msg.textContent = `Live fetch failed (${e.message}). Showing a labeled sample snapshot — tap Refresh when online.`;
      }
    }
  }
  el('refreshStatusBtn').addEventListener('click', loadStatus);
  el('copyStatusBtn').addEventListener('click', () => copyText(JSON.stringify(currentSnapshot, null, 2) + '\n', 'Status JSON copied'));

  function renderServices() {
    const found = searchServices(SERVICES, el('svcSearch').value, el('svcCat').value);
    const wrap = el('svcList');
    wrap.innerHTML = '';
    for (const s of found) {
      const card = document.createElement('div'); card.className = 'svc-card';
      const head = document.createElement('div'); head.className = 'svc-head';
      const title = document.createElement('span'); title.className = 'svc-title'; title.textContent = s.name;
      const badge = document.createElement('span'); badge.className = 'ag-badge ag-badge-neutral'; badge.textContent = s.cat;
      head.append(title, badge);
      const url = document.createElement('div'); url.className = 'svc-url'; url.textContent = s.url;
      const desc = document.createElement('div'); desc.className = 'svc-desc'; desc.textContent = s.desc;
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const open = document.createElement('button');
      open.type = 'button'; open.className = 'ag-btn ag-btn-tonal'; open.textContent = 'Open';
      open.addEventListener('click', () => { openExternal(s.url); });
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy URL';
      copy.addEventListener('click', () => copyText(s.url, 'Service URL copied'));
      actions.append(open, copy);
      card.append(head, url, desc, actions);
      wrap.appendChild(card);
    }
    el('svcEmpty').hidden = found.length > 0;
  }
  el('svcSearch').addEventListener('input', renderServices);
  el('svcCat').addEventListener('change', renderServices);

  function renderNews(items, origin) {
    const wrap = el('newsList');
    wrap.innerHTML = '';
    for (const n of items || []) {
      const card = document.createElement('div'); card.className = 'news-card';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = n.title;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = n.date || '';
      txt.append(strong, sub);
      if (n.desc) {
        const d = document.createElement('div'); d.className = 'news-desc'; d.textContent = n.desc;
        txt.appendChild(d);
      }
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      if (n.link) {
        const open = document.createElement('button');
        open.type = 'button'; open.className = 'ag-btn ag-btn-tonal'; open.textContent = 'Open';
        open.addEventListener('click', () => { openExternal(n.link); });
        actions.appendChild(open);
      }
      const col = document.createElement('span'); col.style.flex = '1'; col.style.minWidth = '0';
      col.append(txt);
      if (actions.children.length) col.appendChild(actions);
      card.appendChild(col);
      if (origin === 'sample') card.appendChild(badge('SAMPLE', 'ag-badge-neutral'));
      wrap.appendChild(card);
    }
    el('newsEmpty').hidden = (items || []).length > 0;
  }
  async function loadNews() {
    const msg = el('newsMsg');
    msg.textContent = 'Fetching feed…';
    msg.classList.remove('ok');
    try {
      const xml = await fetchText(FEED_URL);
      const items = parseRssItems(xml);
      if (!items.length) throw new Error('Feed returned no items.');
      currentNews = items;
      storage.set('afLastNews', items);
      renderNews(items, 'live');
      msg.textContent = `Live feed: ${items.length} item(s).`;
      msg.classList.add('ok');
    } catch (e) {
      const cached = storage.get('afLastNews', null);
      if (cached && cached.length) {
        renderNews(cached, 'cached');
        msg.textContent = `Live fetch failed (${e.message}). Showing saved feed items.`;
      } else {
        renderNews(SAMPLE_NEWS, 'sample');
        msg.textContent = `Live fetch failed (${e.message}). Showing a labeled sample item.`;
      }
    }
    newsLoadedOnce = true;
  }
  el('refreshNewsBtn').addEventListener('click', loadNews);

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(pn => { pn.hidden = pn.id !== `tab-${tab}`; });
    document.querySelectorAll('.ag-navbar-item').forEach(b => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-selected', String(active));
    });
    window.scrollTo({ top: 0 });
    if (tab === 'news' && !newsLoadedOnce) loadNews();
  }
  document.querySelectorAll('.ag-navbar-item').forEach(b =>
    b.addEventListener('click', () => { showTab(b.dataset.tab); AG?.device?.haptic?.('selection'); }));
  if (AG?.onBack) {
    AG.onBack(() => {
      if (currentTab !== 'status') { showTab('status'); return true; }
      return false;
    });
  }

  globalThis.__adminForgeDeck = {
    parseStatusPage, parseHeartbeat, attachHeartbeat, overallStatus, parseRssItems,
    searchServices, statusLabel, statusClass, formatAge, SERVICES, SAMPLE_SNAPSHOT,
    state: () => ({ monitors: (currentSnapshot?.monitors || []).length, sample: !!currentSnapshot?.sample, services: SERVICES.length, news: (currentNews || []).length }),
    snapshot: () => currentSnapshot,
  };

  renderStatus(currentSnapshot && !currentSnapshot.sample ? 'cached' : 'sample');
  renderServices();
  if (currentNews && currentNews.length) renderNews(currentNews, 'cached');
  loadStatus();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
