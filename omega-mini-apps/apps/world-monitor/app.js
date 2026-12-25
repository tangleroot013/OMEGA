// World Monitor (unofficial mini companion) — live situation panels from
// free public feeds: USGS earthquakes, ISS position (WhereTheISS.at),
// Bitcoin mempool fees, and the koala73/worldmonitor GitHub release watch.
// No accounts, no keys, no geo of the user beyond what each feed returns.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
  keys: function () { return Object.keys(memStore); },
};

export const FEEDS = {
  quakes: function (feed) { return 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/' + feed + '.geojson'; },
  iss: 'https://api.wheretheiss.at/v1/satellites/25544',
  fees: 'https://mempool.space/api/v1/fees/recommended',
  release: 'https://api.github.com/repos/koala73/worldmonitor/releases/latest',
};
export const QUAKE_FEEDS = ['2.5_day', '4.5_week', '4.5_month', '1.0_day'];

export function parseUsgsFeed(json) {
  const features = (json && json.features) || [];
  const events = [];
  for (const f of features) {
    const p = f.properties || {};
    const coords = (f.geometry && f.geometry.coordinates) || [];
    events.push({
      id: f.id || '',
      mag: typeof p.mag === 'number' ? p.mag : null,
      place: p.place || 'Unknown location',
      time: p.time || 0,
      updated: p.updated || 0,
      url: p.url || '',
      tsunami: !!p.tsunami,
      lon: typeof coords[0] === 'number' ? coords[0] : null,
      lat: typeof coords[1] === 'number' ? coords[1] : null,
      depth: typeof coords[2] === 'number' ? coords[2] : null,
    });
  }
  events.sort(function (a, b) { return (b.mag || 0) - (a.mag || 0) || b.time - a.time; });
  return events;
}
export function filterQuakes(events, minMag, favOnly, favs) {
  const min = Number(minMag) || 0;
  return (events || []).filter(function (e) {
    if (min > 0 && (e.mag === null || e.mag < min)) return false;
    if (favOnly && !(favs && favs[e.id])) return false;
    return true;
  });
}
export function normalizeIss(j) {
  if (!j || typeof j.latitude !== 'number' || typeof j.longitude !== 'number') return null;
  return {
    lat: j.latitude, lon: j.longitude,
    altitudeKm: typeof j.altitude === 'number' ? Math.round(j.altitude * 10) / 10 : null,
    velocityKmh: typeof j.velocity === 'number' ? Math.round(j.velocity) : null,
    visibility: j.visibility || null,
    footprintKm: typeof j.footprint === 'number' ? Math.round(j.footprint) : null,
    timestamp: j.timestamp ? j.timestamp * 1000 : null,
  };
}
export function normalizeFees(j) {
  if (!j || typeof j.fastestFee !== 'number') return null;
  return {
    fastest: j.fastestFee, halfHour: j.halfHourFee, hour: j.hourFee,
    economy: j.economyFee, minimum: j.minimumFee,
  };
}
export function classifyAsset(name) {
  const n = String(name || '').toLowerCase();
  if (n.includes('aarch64') || n.includes('arm64')) return 'Apple Silicon / ARM64';
  if (n.includes('x86_64') || n.includes('x64') || n.includes('intel')) return 'x86_64 / Intel';
  if (n.endsWith('.dmg')) return 'macOS';
  if (n.endsWith('.exe') || n.endsWith('.msi')) return 'Windows';
  if (n.includes('appimage') || n.endsWith('.deb') || n.endsWith('.rpm')) return 'Linux';
  return 'Other';
}
export function normalizeRelease(j) {
  return {
    tag: j.tag_name || '',
    name: j.name || j.tag_name || '',
    publishedAt: j.published_at || '',
    prerelease: !!j.prerelease,
    htmlUrl: j.html_url || '',
    assets: (j.assets || []).map(function (a) {
      return {
        name: a.name, size: a.size || 0, downloads: a.download_count || 0,
        url: a.browser_download_url || '', arch: classifyAsset(a.name),
      };
    }),
  };
}
export function compareVersions(a, b) {
  const parse = function (v) {
    const s = String(v || '').trim().replace(/^v/i, '').split(/[-+]/)[0];
    return s.split('.').map(function (x) { const n = parseInt(x, 10); return Number.isFinite(n) ? n : 0; });
  };
  const pa = parse(a), pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
}
export function projectIss(lat, lon, width, height) {
  return {
    x: ((Number(lon) + 180) / 360) * width,
    y: ((90 - Number(lat)) / 180) * height,
  };
}
export function formatCoord(lat, lon) {
  const la = Math.abs(Number(lat)).toFixed(2) + '° ' + (Number(lat) >= 0 ? 'N' : 'S');
  const lo = Math.abs(Number(lon)).toFixed(2) + '° ' + (Number(lon) >= 0 ? 'E' : 'W');
  return la + ', ' + lo;
}
export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return v + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let x = v / 1024, i = 0;
  while (x >= 1024 && i < units.length - 1) { x /= 1024; i++; }
  return x.toFixed(1) + ' ' + units[i];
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
function fmtTime(ts) { return ts ? new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'; }

function init() {
  let settings = Object.assign({ installedVersion: '2.11.11', autoRefresh: true, feed: '2.5_day', minMag: '0' }, storage.get('wm.settings', {}) || {});
  let favs = storage.get('wm.favs', {}) || {};
  let note = storage.get('wm.note', '') || '';
  let quakes = [];
  let currentTab = 'live';
  let refreshTimer = null;
  let fetching = false;

  function saveSettings() { storage.set('wm.settings', settings); }
  function saveFavs() { storage.set('wm.favs', favs); }
  function panelMsg(id, text, ok) {
    const m = el(id);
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
  async function fetchJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' from ' + new URL(url).hostname);
    return await res.json();
  }

  // ---- earthquakes ----
  function magClass(mag) {
    if (mag === null || mag === undefined) return '';
    if (mag >= 6) return 'mag-high';
    if (mag >= 4.5) return 'mag-med';
    return 'mag-low';
  }
  function renderQuakes() {
    const visible = filterQuakes(quakes, el('quakeMin').value, el('favOnlyQuakes').checked, favs);
    const wrap = el('quakeList');
    wrap.innerHTML = '';
    el('quakeMeta').textContent = quakes.length
      ? visible.length + ' shown of ' + quakes.length + ' in feed · updated ' + fmtTime(Date.now())
      : 'No earthquake data yet — tap refresh.';
    for (const e of visible) {
      const card = elem('div', 'ag-card ag-card-outlined quake-card');
      const head = elem('div', 'quake-head');
      const badge = elem('span', 'ag-badge mag-badge ' + magClass(e.mag), e.mag === null ? '?' : 'M' + e.mag.toFixed(1));
      const title = elem('span', 'quake-title', e.place);
      head.append(badge, title);
      const meta = elem('p', 'ag-caption ag-muted quake-meta',
        fmtTime(e.time) + (e.depth !== null ? ' · depth ' + Math.round(e.depth) + ' km' : '') +
        (e.lat !== null && e.lon !== null ? ' · ' + formatCoord(e.lat, e.lon) : '') + (e.tsunami ? ' · 🌊 tsunami flag' : ''));
      const actions = elem('div', 'quake-actions');
      const fav = elem('button', 'ag-btn ag-btn-tonal icon-btn' + (favs[e.id] ? ' is-fav' : ''), favs[e.id] ? '★' : '☆');
      fav.type = 'button';
      fav.setAttribute('aria-label', (favs[e.id] ? 'Unfavorite ' : 'Favorite ') + e.place);
      fav.addEventListener('click', function () {
        if (favs[e.id]) delete favs[e.id]; else favs[e.id] = true;
        saveFavs(); renderQuakes();
      });
      const copy = elem('button', 'ag-btn ag-btn-tonal', 'Copy summary');
      copy.type = 'button';
      copy.addEventListener('click', function () {
        copyText('M' + (e.mag === null ? '?' : e.mag.toFixed(1)) + ' — ' + e.place + ' · ' + fmtTime(e.time) + (e.url ? ' · ' + e.url : ''), 'Quake summary copied');
      });
      actions.append(fav, copy);
      if (e.url) {
        const open = elem('a', 'ag-btn', 'USGS ↗');
        open.href = e.url;
        open.target = '_blank';
        open.rel = 'noopener noreferrer';
        actions.appendChild(open);
      }
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
  }
  async function refreshQuakes() {
    const feed = QUAKE_FEEDS.includes(el('quakeFeed').value) ? el('quakeFeed').value : '2.5_day';
    settings.feed = feed; saveSettings();
    if (!(await ensureNetwork())) { panelMsg('quakeMsg', 'Network permission needed for earthquake.usgs.gov.', false); return; }
    panelMsg('quakeMsg', 'Fetching USGS feed…', false);
    try {
      const j = await fetchJson(FEEDS.quakes(feed));
      quakes = parseUsgsFeed(j);
      renderQuakes();
      panelMsg('quakeMsg', '', true);
    } catch (e) {
      panelMsg('quakeMsg', e && e.name === 'NotAllowedError' ? 'Network permission denied for earthquake.usgs.gov.' : 'Quake fetch failed: ' + (e && e.message ? e.message : e), false);
    }
  }
  el('refreshQuakesBtn').addEventListener('click', refreshQuakes);
  el('quakeFeed').addEventListener('change', function () { renderQuakes(); refreshQuakes(); });
  el('quakeMin').addEventListener('change', function () { settings.minMag = el('quakeMin').value; saveSettings(); renderQuakes(); });
  el('favOnlyQuakes').addEventListener('change', renderQuakes);

  // ---- ISS ----
  function drawIssMap(iss) {
    const cv = el('issMap');
    if (!cv || !iss) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const wCss = cv.clientWidth || 320, hCss = cv.clientHeight || 170;
    cv.width = Math.round(wCss * dpr); cv.height = Math.round(hCss * dpr);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.documentElement);
    const grid = cs.getPropertyValue('--ag-outline-variant').trim() || '#888';
    const ink = cs.getPropertyValue('--ag-on-surface-variant').trim() || '#888';
    ctx.clearRect(0, 0, wCss, hCss);
    ctx.strokeStyle = grid;
    ctx.fillStyle = ink;
    ctx.font = '10px system-ui, sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = (hCss * i) / 4;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(wCss, y); ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const x = (wCss * i) / 4;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, hCss); ctx.stroke();
    }
    ctx.fillText('90°N', 4, 12);
    ctx.fillText('90°S', 4, hCss - 4);
    ctx.fillText('180°W', 4, hCss / 2 - 4);
    ctx.fillText('180°E', wCss - 34, hCss / 2 - 4);
    const p = projectIss(iss.lat, iss.lon, wCss, hCss);
    if (iss.footprintKm) {
      const r = (iss.footprintKm / 2 / 40075) * wCss * 2;
      ctx.strokeStyle = '#EF6C00';
      ctx.fillStyle = 'rgba(239,108,0,0.12)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#EF6C00';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillText('ISS', Math.min(wCss - 24, p.x + 8), Math.max(12, p.y - 6));
  }
  async function refreshIss() {
    if (!(await ensureNetwork())) { panelMsg('issMsg', 'Network permission needed for api.wheretheiss.at.', false); return; }
    try {
      const iss = normalizeIss(await fetchJson(FEEDS.iss));
      if (!iss) throw new Error('Unexpected ISS response');
      const rows = [
        ['Position', formatCoord(iss.lat, iss.lon)],
        ['Altitude', iss.altitudeKm !== null ? iss.altitudeKm + ' km' : '—'],
        ['Velocity', iss.velocityKmh !== null ? iss.velocityKmh.toLocaleString() + ' km/h' : '—'],
        ['Visibility', iss.visibility || '—'],
        ['Footprint Ø', iss.footprintKm !== null ? iss.footprintKm.toLocaleString() + ' km' : '—'],
        ['Fix time', iss.timestamp ? fmtTime(iss.timestamp) : '—'],
      ];
      const wrap = el('issStats');
      wrap.innerHTML = '';
      for (const [k, v] of rows) {
        const row = elem('div', 'ag-row');
        row.append(elem('span', 'ag-caption ag-muted grow', k), elem('span', null, v));
        wrap.appendChild(row);
      }
      panelMsg('issMsg', '', true);
      requestAnimationFrame(function () { drawIssMap(iss); });
    } catch (e) {
      panelMsg('issMsg', 'ISS fetch failed: ' + (e && e.message ? e.message : e), false);
    }
  }
  el('refreshIssBtn').addEventListener('click', refreshIss);

  // ---- fees ----
  async function refreshFees() {
    if (!(await ensureNetwork())) { panelMsg('feeMsg', 'Network permission needed for mempool.space.', false); return; }
    try {
      const f = normalizeFees(await fetchJson(FEEDS.fees));
      if (!f) throw new Error('Unexpected fees response');
      el('feeFastest').textContent = f.fastest;
      el('feeHalf').textContent = f.halfHour;
      el('feeHour').textContent = f.hour;
      el('feeMin').textContent = f.minimum;
      el('feeEconomy').textContent = f.economy;
      panelMsg('feeMsg', '', true);
    } catch (e) {
      panelMsg('feeMsg', 'Fees fetch failed: ' + (e && e.message ? e.message : e), false);
    }
  }
  el('refreshFeesBtn').addEventListener('click', refreshFees);

  // ---- release watch ----
  function renderRelease(rel) {
    el('relTag').textContent = rel ? rel.tag || '—' : '—';
    el('relName').textContent = rel ? rel.name : '';
    el('relMeta').textContent = rel
      ? 'koala73/worldmonitor · published ' + (rel.publishedAt ? fmtTime(Date.parse(rel.publishedAt)) : '—') + ' · ' + rel.assets.length + ' assets'
      : 'Not fetched yet.';
    const badge = el('relBadge');
    if (rel && settings.installedVersion) {
      const cmp = compareVersions(rel.tag, settings.installedVersion);
      badge.hidden = false;
      badge.textContent = cmp > 0 ? 'Update available' : cmp === 0 ? 'Up to date ✓' : 'Newer than latest?';
      badge.className = 'ag-badge ' + (cmp > 0 ? 'ag-badge-warning' : 'ag-badge-success');
    } else {
      badge.hidden = true;
    }
    const wrap = el('relAssets');
    wrap.innerHTML = '';
    for (const a of rel ? rel.assets : []) {
      const card = elem('div', 'ag-card ag-card-outlined asset-card');
      const head = elem('div', 'asset-head');
      const name = elem('span', 'asset-name ag-selectable', a.name);
      head.appendChild(name);
      const meta = elem('div', 'asset-meta');
      for (const t of [a.arch, formatBytes(a.size), a.downloads + ' downloads']) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', t));
      const actions = elem('div', 'asset-actions');
      if (a.url) {
        const open = elem('a', 'ag-btn', 'Open download ↗');
        open.href = a.url; open.target = '_blank'; open.rel = 'noopener';
        actions.appendChild(open);
      }
      const copy = elem('button', 'ag-btn ag-btn-tonal', 'Copy link');
      copy.type = 'button';
      copy.addEventListener('click', function () { if (a.url) copyText(a.url, 'Asset link copied'); });
      actions.appendChild(copy);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
  }
  async function refreshRelease() {
    if (!(await ensureNetwork())) { panelMsg('relMsg', 'Network permission needed for api.github.com.', false); return; }
    try {
      const rel = normalizeRelease(await fetchJson(FEEDS.release));
      renderRelease(rel);
      panelMsg('relMsg', '', true);
    } catch (e) {
      panelMsg('relMsg', 'Release fetch failed: ' + (e && e.message ? e.message : e), false);
    }
  }
  el('refreshRelBtn').addEventListener('click', refreshRelease);
  el('saveVerBtn').addEventListener('click', function () {
    settings.installedVersion = el('installedVer').value.trim().replace(/^v/i, '');
    saveSettings();
    panelMsg('relMsg', 'Installed version saved: ' + (settings.installedVersion || '(none)'), true);
    refreshRelease();
  });

  async function refreshAll() {
    if (fetching) return;
    fetching = true;
    el('pageMsg').textContent = '';
    const results = await Promise.allSettled([refreshQuakes(), refreshIss(), refreshFees(), refreshRelease()]);
    fetching = false;
    const okCount = results.filter(function (r) { return r.status === 'fulfilled'; }).length;
    el('lastUpdated').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (okCount < results.length) {
      el('pageMsg').textContent = 'Some panels failed — see their messages below (cached content stays visible where available).';
    }
    if (AG && AG.device && AG.device.haptic) AG.device.haptic(okCount === results.length ? 'success' : 'warning');
  }
  el('refreshAllBtn').addEventListener('click', refreshAll);
  el('autoRefresh').addEventListener('change', function () {
    settings.autoRefresh = el('autoRefresh').checked;
    saveSettings();
    armAutoRefresh();
  });
  function armAutoRefresh() {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    if (settings.autoRefresh) {
      refreshTimer = setInterval(function () { if (!document.hidden) refreshAll(); }, 120000);
    }
  }

  el('saveNoteBtn').addEventListener('click', function () {
    note = el('sitNote').value;
    storage.set('wm.note', note);
    const m = el('noteMsg');
    m.textContent = 'Note saved on-device.';
    m.classList.add('ok');
    toast('Note saved');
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
      if (currentTab !== 'live') { showTab('live'); return true; }
      return false;
    });
  }

  globalThis.__worldmonitor = {
    state: function () {
      return { quakes: quakes.length, favs: Object.keys(favs), feed: settings.feed, installed: settings.installedVersion, live: settings.autoRefresh };
    },
    refreshAll,
  };

  el('quakeFeed').value = QUAKE_FEEDS.includes(settings.feed) ? settings.feed : '2.5_day';
  el('quakeMin').value = String(settings.minMag || '0');
  el('autoRefresh').checked = !!settings.autoRefresh;
  el('installedVer').value = settings.installedVersion || '';
  el('sitNote').value = note || '';
  renderQuakes();
  armAutoRefresh();
  refreshAll();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
