// Find My IP — live ipify checker (IPv4/IPv6/either), on-device change
// history, and offline IP tools. No geo lookup, no accounts, no monitoring
// service: refresh is manual, change detection happens on each fetch.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const ENDPOINTS = {
  v4: 'https://api.ipify.org?format=json',
  v6: 'https://api6.ipify.org?format=json',
  either: 'https://api64.ipify.org?format=json',
};

// ------------------------------------------------------------ IPv4 parsing
export function parseIpv4(input) {
  const s = String(input || '').trim();
  const parts = s.split('.');
  if (parts.length !== 4) return { ok: false, error: 'Expected 4 dot-separated octets.' };
  const octets = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { ok: false, error: 'Octet "' + p + '" is not a number.' };
    if (p.length > 1 && p.startsWith('0')) return { ok: false, error: 'Octet "' + p + '" has a leading zero.' };
    const n = Number(p);
    if (n > 255) return { ok: false, error: 'Octet "' + p + '" is over 255.' };
    octets.push(n);
  }
  const int = (((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0);
  return { ok: true, version: 4, octets, int, canonical: octets.join('.') };
}
export function intToIpv4(n) {
  const u = Number(n) >>> 0;
  return [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255].join('.');
}

// ------------------------------------------------------------ IPv6 parsing
export function parseIpv6(input) {
  const s = String(input || '').trim();
  if (!s) return { ok: false, error: 'Empty address.' };
  if (s.includes('.')) return { ok: false, error: 'Embedded IPv4 tails are not supported — expand to hextets.' };
  if (s.includes('%')) return { ok: false, error: 'Zone identifiers (%) are not supported.' };
  const dbl = s.split('::');
  if (dbl.length > 2) return { ok: false, error: 'At most one "::" compression is allowed.' };
  const parseSide = function (side) {
    if (side === '') return [];
    const out = [];
    for (const g of side.split(':')) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  };
  const left = parseSide(dbl[0]);
  const right = dbl.length === 2 ? parseSide(dbl[1]) : null;
  if (left === null || (dbl.length === 2 && right === null)) return { ok: false, error: 'Invalid hextet (1-4 hex digits expected).' };
  let hextets;
  if (dbl.length === 2) {
    const missing = 8 - left.length - right.length;
    if (missing < 1) return { ok: false, error: '"::" must compress at least one hextet.' };
    hextets = [...left, ...Array(missing).fill(0), ...right];
  } else {
    if (left.length !== 8) return { ok: false, error: 'Without "::" exactly 8 hextets are required.' };
    hextets = left;
  }
  const expanded = hextets.map(function (h) { return h.toString(16).padStart(4, '0'); }).join(':');
  // canonical: longest zero run (>=2, first wins) -> ::
  let bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
  hextets.forEach(function (h, i) {
    if (h === 0) { if (curStart < 0) { curStart = i; curLen = 1; } else curLen++; if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; } }
    else { curStart = -1; curLen = 0; }
  });
  let canonical;
  if (bestLen < 2) {
    canonical = hextets.map(function (h) { return h.toString(16); }).join(':');
  } else {
    const l = hextets.slice(0, bestStart).map(function (h) { return h.toString(16); }).join(':');
    const r = hextets.slice(bestStart + bestLen).map(function (h) { return h.toString(16); }).join(':');
    canonical = l + '::' + r;
  }
  return { ok: true, version: 6, hextets, canonical, expanded };
}

export function classifyParsed(p) {
  if (!p || !p.ok) return { ok: false, error: (p && p.error) || 'Invalid IP address.' };
  if (p.version === 4) {
    const o = p.octets;
    let scope = 'public', labels = ['globally routable (public)'];
    if (p.canonical === '255.255.255.255') { scope = 'reserved'; labels = ['broadcast', 'reserved']; }
    else if (o[0] === 127) { scope = 'loopback'; labels = ['loopback 127.0.0.0/8']; }
    else if (o[0] === 10 || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168)) { scope = 'private'; labels = ['private RFC1918']; }
    else if (o[0] === 100 && o[1] >= 64 && o[1] <= 127) { scope = 'cgnat'; labels = ['CGNAT shared address space 100.64.0.0/10']; }
    else if (o[0] === 169 && o[1] === 254) { scope = 'link-local'; labels = ['link-local 169.254.0.0/16']; }
    else if ((o[0] === 192 && o[1] === 0 && o[2] === 2) || (o[0] === 198 && o[1] === 51 && o[2] === 100) || (o[0] === 203 && o[1] === 0 && o[2] === 113)) { scope = 'documentation'; labels = ['documentation TEST-NET (never a real assigned address)']; }
    else if (o[0] === 0) { scope = 'reserved'; labels = ['reserved 0.0.0.0/8 ("this host")']; }
    else if (o[0] >= 224 && o[0] <= 239) { scope = 'multicast'; labels = ['multicast 224.0.0.0/4']; }
    else if (o[0] >= 240) { scope = 'reserved'; labels = ['reserved 240.0.0.0/4']; }
    return { ok: true, version: 4, canonical: p.canonical, expanded: p.canonical, scope, labels };
  }
  const h = p.hextets;
  let scope = 'public', labels = ['global unicast 2000::/3'];
  const allZero = h.every(function (x) { return x === 0; });
  if (allZero) { scope = 'reserved'; labels = ['unspecified ::']; }
  else if (h.slice(0, 7).every(function (x) { return x === 0; }) && h[7] === 1) { scope = 'loopback'; labels = ['loopback ::1']; }
  else if ((h[0] & 0xfe00) === 0xfc00) { scope = 'private'; labels = ['unique local fc00::/7 (private)']; }
  else if ((h[0] & 0xffc0) === 0xfe80) { scope = 'link-local'; labels = ['link-local fe80::/10']; }
  else if ((h[0] & 0xff00) === 0xff00) { scope = 'multicast'; labels = ['multicast ff00::/8']; }
  else if (h[0] === 0x2001 && h[1] === 0x0db8) { scope = 'documentation'; labels = ['documentation 2001:db8::/32 (never a real assigned address)']; }
  else if ((h[0] & 0xe000) !== 0x2000) { scope = 'reserved'; labels = ['not global unicast (reserved)']; }
  return { ok: true, version: 6, canonical: p.canonical, expanded: p.expanded, scope, labels };
}
export function classifyIp(input) {
  const s = String(input || '').trim();
  return classifyParsed(s.includes(':') ? parseIpv6(s) : parseIpv4(s));
}

// ------------------------------------------------------------ CIDR (IPv4)
export function cidrInfo(input) {
  const s = String(input || '').trim();
  const m = /^(.+)\/(\d{1,2})$/.exec(s);
  if (!m) return { ok: false, error: 'Use CIDR form a.b.c.d/n, e.g. 192.168.1.0/24.' };
  const host = parseIpv4(m[1]);
  if (!host.ok) return { ok: false, error: host.error };
  const prefix = Number(m[2]);
  if (prefix < 0 || prefix > 32) return { ok: false, error: 'Prefix must be between 0 and 32.' };
  const mask = prefix === 0 ? 0 : ((0xffffffff << (32 - prefix)) >>> 0);
  const network = (host.int & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = Math.pow(2, 32 - prefix);
  const usable = prefix === 32 ? 1 : prefix === 31 ? 2 : total - 2;
  const first = prefix < 31 ? network + 1 : network;
  const last = prefix < 31 ? broadcast - 1 : broadcast;
  return {
    ok: true, prefix, hostCanonical: host.canonical,
    network: intToIpv4(network), broadcast: intToIpv4(broadcast),
    netmask: intToIpv4(mask), wildcard: intToIpv4((~mask) >>> 0),
    firstUsable: intToIpv4(first >>> 0), lastUsable: intToIpv4(last >>> 0),
    totalAddresses: total, usableHosts: usable,
  };
}

// ------------------------------------------------- change history (pure)
export function recordIfChanged(currentIn, family, ip, atIso) {
  const current = { ...(currentIn || {}) };
  const prevEntry = current[family] || null;
  const prev = prevEntry ? prevEntry.ip : null;
  current[family] = { ip, at: atIso, provider: 'ipify' };
  const changed = prev !== null && prev !== ip;
  const entry = (!prev || changed) ? { family, ip, prev: prev || null, at: atIso, provider: 'ipify' } : null;
  return { current, entry, changed };
}
export function validateFetched(text, family) {
  const s = String(text || '').trim();
  if (family === 'v4') { const p = parseIpv4(s); return p.ok ? p.canonical : null; }
  if (family === 'v6') { const p = parseIpv6(s); return p.ok ? p.canonical : null; }
  const either = s.includes(':') ? parseIpv6(s) : parseIpv4(s);
  return either.ok ? either.canonical : null;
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
  } catch (e) { toast('Copy failed — long-press the value to copy manually'); }
}
function elem(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function init() {
  let current = storage.get('findmyip.current', {}) || {};
  let history = storage.get('findmyip.history', []) || [];
  let currentTab = 'check';
  let lastClassifyText = '';
  let lastCidrText = '';

  function saveCurrent() { storage.set('findmyip.current', current); }
  function saveHistory() { storage.set('findmyip.history', history.slice(0, 200)); }

  async function ensureNetwork() {
    if (!AG || !AG.permissions) return true;
    try {
      if (AG.permissions.query('network') === 'granted') return true;
      return (await AG.permissions.request('network')) === 'granted';
    } catch (e) { return false; }
  }

  function renderCards() {
    for (const fam of ['v4', 'v6', 'either']) {
      const entry = current[fam];
      el('ip-' + fam).textContent = entry ? entry.ip : '—';
      const sub = el('sub-' + fam);
      const base = { v4: 'api.ipify.org', v6: 'api6.ipify.org', either: 'api64.ipify.org' }[fam];
      sub.textContent = entry ? base + ' · checked ' + new Date(entry.at).toLocaleString() : base;
      if (fam !== 'either') {
        const card = el('card-' + fam);
        const badge = card.querySelector('.changed-badge');
        badge.hidden = !(entry && entry.changed);
      }
    }
    const times = ['v4', 'v6', 'either'].map(function (f) { return current[f] && current[f].at ? Date.parse(current[f].at) : 0; }).filter(Boolean);
    el('lastChecked').textContent = times.length ? 'Last checked ' + new Date(Math.max(...times)).toLocaleString() : 'Not checked yet';
    renderRecent();
    renderHistory();
  }
  function renderRecent() {
    const wrap = el('recentList');
    wrap.innerHTML = '';
    const recent = history.slice(0, 3);
    el('recentEmpty').hidden = recent.length > 0;
    for (const h of recent) {
      const c = elem('div', 'ag-card ag-card-outlined recent-item');
      const t = elem('div', 'rt', h.ip);
      const m = elem('div', 'ag-caption ag-muted', h.family.toUpperCase() + ' · ' + new Date(h.at).toLocaleString() + (h.prev ? ' · was ' + h.prev : ' · first seen'));
      c.append(t, m);
      wrap.appendChild(c);
    }
  }
  function renderHistory() {
    const q = el('historySearch').value.trim().toLowerCase();
    const wrap = el('historyList');
    wrap.innerHTML = '';
    const visible = history.filter(function (h) { return !q || h.ip.toLowerCase().includes(q) || h.family.includes(q); });
    el('historyStats').textContent = history.length ? history.length + ' recorded change' + (history.length === 1 ? '' : 's') + ' (newest first, on-device only)' : '';
    el('historyEmpty').hidden = visible.length > 0;
    for (const h of visible) {
      const card = elem('div', 'ag-card ag-card-outlined hist-item');
      const head = elem('div', 'hist-head');
      const ip = elem('span', 'hist-ip ag-selectable', h.ip);
      const badge = elem('span', 'ag-badge ag-badge-primary', h.family.toUpperCase());
      head.append(ip, badge);
      const meta = elem('p', 'ag-caption ag-muted hist-meta',
        new Date(h.at).toLocaleString() + ' · via ' + h.provider + (h.prev ? ' · previously ' + h.prev : ' · first seen for this family'));
      const actions = elem('div', 'hist-actions');
      const copy = elem('button', 'ag-btn ag-btn-tonal', 'Copy IP');
      copy.type = 'button';
      copy.addEventListener('click', function () { copyText(h.ip, 'IP copied'); });
      actions.appendChild(copy);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
  }
  el('historySearch').addEventListener('input', renderHistory);
  el('clearHistoryBtn').addEventListener('click', async function () {
    if (!history.length) { toast('History is already empty'); return; }
    const ok = AG && AG.ui && AG.ui.confirm
      ? await AG.ui.confirm({ title: 'Clear address history?', message: 'Recorded IP changes on this phone will be deleted. Current IPs stay.', ok: 'Clear', destructive: true })
      : confirm('Clear address history?');
    if (!ok) return;
    history = []; saveHistory(); renderHistory(); renderRecent();
    toast('History cleared');
  });
  el('copyHistoryBtn').addEventListener('click', function () {
    if (!history.length) { toast('History is empty'); return; }
    const text = history.map(function (h) { return new Date(h.at).toISOString() + '  ' + h.family.toUpperCase().padEnd(6) + ' ' + h.ip + (h.prev ? '  (was ' + h.prev + ')' : ''); }).join('\n');
    copyText(text, 'History copied');
  });

  async function fetchFamily(family, quiet) {
    const sub = el('sub-' + family);
    if (!(await ensureNetwork())) {
      sub.textContent = 'Network permission needed — allow api.ipify.org in the prompt or App info.';
      if (!quiet) el('checkMsg').textContent = 'Network permission for ipify was not granted.';
      return null;
    }
    sub.textContent = 'Fetching…';
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 15000);
    try {
      const res = await fetch(ENDPOINTS[family], { headers: { Accept: 'application/json' }, credentials: 'omit', signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      const ip = validateFetched(j && j.ip, family);
      if (!ip) throw new Error('Unexpected response from ipify');
      const at = new Date().toISOString();
      const rec = recordIfChanged(current, family, ip, at);
      current = rec.current;
      if (current[family]) current[family].changed = rec.changed;
      saveCurrent();
      if (rec.entry) { history.unshift(rec.entry); saveHistory(); }
      renderCards();
      if (!quiet) {
        toast(rec.changed ? 'IP changed: ' + ip : 'Fetched ' + ip);
        if (rec.changed) el('checkMsg').textContent = 'Address changed (was ' + rec.entry.prev + ') — recorded in History.';
      }
      return ip;
    } catch (e) {
      clearTimeout(timer);
      sub.textContent = 'Fetch failed: ' + (e && e.name === 'AbortError' ? 'timed out' : (e && e.message ? e.message : e));
      if (!quiet) el('checkMsg').textContent = 'Could not fetch ' + family.toUpperCase() + ' — check your connection and try again.';
      return null;
    }
  }
  el('fetch-v4').addEventListener('click', function () { fetchFamily('v4', false); });
  el('fetch-v6').addEventListener('click', function () { fetchFamily('v6', false); });
  el('fetch-either').addEventListener('click', function () { fetchFamily('either', false); });
  el('refreshAllBtn').addEventListener('click', async function () {
    el('checkMsg').textContent = '';
    const a = await fetchFamily('v4', true);
    const b = await fetchFamily('v6', true);
    el('checkMsg').textContent = (a || b) ? 'Refresh complete.' : 'Refresh failed — see the cards above.';
    el('checkMsg').classList.toggle('ok', !!(a || b));
  });
  el('copy-v4').addEventListener('click', function () { if (current.v4) copyText(current.v4.ip, 'IPv4 copied'); else toast('Fetch IPv4 first'); });
  el('copy-v6').addEventListener('click', function () { if (current.v6) copyText(current.v6.ip, 'IPv6 copied'); else toast('Fetch IPv6 first'); });
  el('copy-either').addEventListener('click', function () { if (current.either) copyText(current.either.ip, 'IP copied'); else toast('Fetch this IP first'); });

  // tools
  el('classifyBtn').addEventListener('click', function () {
    const out = el('classifyOut');
    const r = classifyIp(el('toolIp').value);
    if (!r.ok) {
      lastClassifyText = '';
      out.hidden = false;
      out.textContent = 'Invalid IP address: ' + r.error;
      el('copyClassifyBtn').hidden = true;
      return;
    }
    const lines = [
      'Input: ' + el('toolIp').value.trim(),
      'Version: IPv' + r.version,
      'Canonical: ' + r.canonical,
    ];
    if (r.version === 6) lines.push('Expanded: ' + r.expanded);
    lines.push('Scope: ' + r.scope, 'Labels: ' + r.labels.join('; '));
    lastClassifyText = lines.join('\n');
    out.hidden = false;
    out.textContent = lastClassifyText;
    el('copyClassifyBtn').hidden = false;
  });
  el('copyClassifyBtn').addEventListener('click', function () { if (lastClassifyText) copyText(lastClassifyText, 'Result copied'); });
  el('cidrBtn').addEventListener('click', function () {
    const out = el('cidrOut');
    const r = cidrInfo(el('cidrInput').value);
    if (!r.ok) {
      lastCidrText = '';
      out.hidden = false;
      out.textContent = 'Invalid CIDR: ' + r.error;
      el('copyCidrBtn').hidden = true;
      return;
    }
    const lines = [
      'CIDR: ' + r.hostCanonical + '/' + r.prefix,
      'Network: ' + r.network,
      'Netmask: ' + r.netmask,
      'Wildcard: ' + r.wildcard,
      'Broadcast: ' + r.broadcast,
      'Usable host range: ' + r.firstUsable + ' - ' + r.lastUsable,
      'Total addresses: ' + r.totalAddresses,
      'Usable hosts: ' + r.usableHosts,
    ];
    lastCidrText = lines.join('\n');
    out.hidden = false;
    out.textContent = lastCidrText;
    el('copyCidrBtn').hidden = false;
  });
  el('copyCidrBtn').addEventListener('click', function () { if (lastCidrText) copyText(lastCidrText, 'Result copied'); });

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
      if (currentTab !== 'check') { showTab('check'); return true; }
      return false;
    });
  }

  renderCards();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
