// Rethink Companion — offline simulation inspired by Rethink DNS + Firewall
// + VPN (CelZero): three modes (VPN proxifier / DNS / Firewall), firestack
// per-app flows, split-tunnel routing (WireGuard / SOCKS5 / HTTP CONNECT),
// DoH/ODoH/DoT/DNSCrypt resolver choice, domain denylists, network monitor.
// Everything here is local planning/simulation state — no traffic is
// filtered, tunneled or resolved by this app. No permissions.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const APPS = [
  { id: 'firefox', name: 'Firefox', cat: 'Utility', conns: 184, domains: 42 },
  { id: 'telegram', name: 'Telegram', cat: 'Social', conns: 96, domains: 18 },
  { id: 'whatsapp', name: 'WhatsApp', cat: 'Social', conns: 121, domains: 15 },
  { id: 'netflix', name: 'Netflix', cat: 'Media', conns: 58, domains: 23 },
  { id: 'youtube', name: 'YouTube', cat: 'Media', conns: 143, domains: 31 },
  { id: 'spotify', name: 'Spotify', cat: 'Media', conns: 67, domains: 19 },
  { id: 'game1', name: 'Shooter (sample game)', cat: 'Games', conns: 88, domains: 12 },
  { id: 'game2', name: 'Puzzle (sample game)', cat: 'Games', conns: 21, domains: 6 },
  { id: 'maps', name: 'Maps (sample)', cat: 'Utility', conns: 74, domains: 27 },
  { id: 'mail', name: 'Mail (sample)', cat: 'Productivity', conns: 39, domains: 11 },
  { id: 'docs', name: 'Docs (sample)', cat: 'Productivity', conns: 52, domains: 14 },
  { id: 'chat', name: 'Chat (sample)', cat: 'Social', conns: 63, domains: 9 },
];
export const APP_CATEGORIES = ['Social', 'Games', 'Utility', 'Productivity', 'Media'];
export const BUILTIN_AD_SUFFIXES = ['doubleclick.net', 'googlesyndication.com', 'ads.example.net', 'tracker.example.com'];
export const BUILTIN_MALWARE_SUFFIXES = ['malware.example.com', 'phishing.example'];
export const RESOLVER_PRESETS = {
  sky: { label: 'Rethink (Cloudflare Workers)', url: 'https://sky.rethinkdns.com/rs' },
  max: { label: 'Rethink MAX (Fly.io)', url: 'https://max.rethinkdns.com' },
  deno: { label: 'Rethink (Deno Deploy)', url: 'https://rdns.deno.dev' },
};
export const CERT_DIGESTS = [
  { flavour: 'Prod (Play Store & website)', sha256: '1f32d432e81a1dc5c00aafeb0c6636cd7819965d174420e59db9675dff7a88e9' },
  { flavour: 'Izzy', sha256: '80e15f1ed5a1ec512c51E14aa29b18c7befe13c1acb6cfec4b87bd31d171fe7f' },
  { flavour: 'Alpha (GitHub)', sha256: '014da2d3c66439105d1238f3bcf5705d63a7ce2da2f54005f72066cf8717bbbf' },
];
export const SEED_TUNNELS = [
  { id: 'tun-wg-sample', name: 'Sample WireGuard', type: 'WireGuard', endpoint: 'wg-sample.example:51820', connected: true },
  { id: 'tun-socks-sample', name: 'Sample SOCKS5 (Tor-style)', type: 'SOCKS5', endpoint: '127.0.0.1:9050', connected: false },
];

export function normalizeDomain(input) {
  let s = String(input ?? '').trim().toLowerCase();
  const schemeAt = s.indexOf('://');
  if (schemeAt !== -1) s = s.slice(schemeAt + 3);
  s = s.split(/[/:?#]/)[0];
  return s.replace(/\.$/, '');
}
export function isValidDomain(domain) {
  const d = normalizeDomain(domain);
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(d);
}
function suffixMatch(norm, entry) {
  const e = normalizeDomain(entry);
  return !!e && (norm === e || norm.endsWith('.' + e));
}
export function isBlockedDomain(domain, customList, useAds, useMalware) {
  const norm = normalizeDomain(domain);
  if (!norm) return { blocked: false, reason: '' };
  for (const e of customList || []) {
    if (suffixMatch(norm, e)) return { blocked: true, reason: 'custom denylist: ' + normalizeDomain(e) };
  }
  if (useAds !== false) {
    for (const e of BUILTIN_AD_SUFFIXES) if (suffixMatch(norm, e)) return { blocked: true, reason: 'ads/trackers denylist (sample): ' + e };
  }
  if (useMalware !== false) {
    for (const e of BUILTIN_MALWARE_SUFFIXES) if (suffixMatch(norm, e)) return { blocked: true, reason: 'malware/phishing denylist (sample): ' + e };
  }
  return { blocked: false, reason: '' };
}
function hashStr(s) {
  let h = 0;
  const t = String(s || '');
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
  return h;
}
export function simulateDns(domain, opts) {
  const o = opts || {};
  const norm = normalizeDomain(domain);
  const verdict = isBlockedDomain(norm, o.customList || [], o.useAds, o.useMalware);
  const latencyMs = 8 + (hashStr(norm) % 40);
  const ips = ['93.184.216.34', '1.1.1.1', '8.8.8.8'];
  return {
    domain: norm,
    blocked: verdict.blocked,
    reason: verdict.reason,
    answer: verdict.blocked ? '0.0.0.0 (blocked)' : ips[hashStr(norm) % ips.length] + ' (sample)',
    latencyMs,
    protocol: o.protocol || 'doh',
  };
}
export function resolveEndpoint(presetId, customUrl, protocol) {
  const proto = String(protocol || 'doh');
  if (presetId && presetId !== 'custom' && RESOLVER_PRESETS[presetId]) {
    const base = RESOLVER_PRESETS[presetId].url;
    return { ok: true, endpoint: proto === 'dot' ? new URL(base).hostname + ':853' : base, errors: [] };
  }
  const u = String(customUrl || '').trim();
  const errors = [];
  if (!u) errors.push('Enter a custom endpoint.');
  else if ((proto === 'doh' || proto === 'odoh') && !/^https:\/\//i.test(u)) errors.push('DoH/ODoH endpoints need an https:// URL.');
  else if (proto === 'dot' && !/^[A-Za-z0-9._-]+(:\d{1,5})?$/.test(u)) errors.push('DoT endpoints look like host or host:853.');
  else if (proto === 'dnscrypt' && !/^(sdns:\/\/|\S+)$/.test(u)) errors.push('DNSCrypt endpoints look like sdns://… or a stamp.');
  return { ok: errors.length === 0, endpoint: u, errors };
}
export function validateTunnel(name, type, endpoint) {
  const issues = [];
  if (!String(name || '').trim()) issues.push('Tunnel needs a name.');
  const ep = String(endpoint || '').trim();
  if (!ep) issues.push('Tunnel needs an endpoint.');
  else if ((type === 'SOCKS5' || type === 'HTTP CONNECT') && !/^\S+:\d{1,5}$/.test(ep)) issues.push(type + ' endpoints look like host:port.');
  else if (type === 'WireGuard' && !/^[A-Za-z0-9._-]+(:\d{1,5})?$/.test(ep)) issues.push('WireGuard endpoints look like host:51820 or a config name.');
  return issues;
}
export function appRule(rules, appId) {
  return rules && rules[appId] === 'block' ? 'block' : 'allow';
}
export function blockedCount(rules) {
  return APPS.filter(a => appRule(rules, a.id) === 'block').length;
}
export function monitorStats(apps, rules, dnsLog) {
  const totalConns = (apps || []).reduce((s, a) => s + (a.conns || 0), 0);
  const log = dnsLog || [];
  return {
    totalConns,
    dnsQueries: log.length,
    blockedQueries: log.filter(q => q.blocked).length,
    blockedApps: blockedCount(rules),
  };
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'ag-badge-neutral');
  b.textContent = text;
  return b;
}

function init() {
  let rules = storage.get('rtRules', {}) || {};
  let globals = storage.get('rtGlobals', {}) || {};
  let mode = storage.get('rtMode', 'firewall') || 'firewall';
  let resolver = storage.get('rtResolver', { preset: 'sky', custom: '', protocol: 'doh' }) || { preset: 'sky', custom: '', protocol: 'doh' };
  let denylist = storage.get('rtDenylist', []) || [];
  let dnsLog = storage.get('rtDnsLog', []) || [];
  let tunnels = storage.get('rtTunnels', null);
  if (!Array.isArray(tunnels)) { tunnels = SEED_TUNNELS.map(t => ({ ...t })); storage.set('rtTunnels', tunnels); }
  let routes = storage.get('rtRoutes', {}) || {};
  let currentTab = 'firewall';

  const $ = {
    modeSel: el('modeSel'), blockedStat: el('blockedStat'),
    glScreenOff: el('glScreenOff'), glBackground: el('glBackground'), glMetered: el('glMetered'), glUnmeteredOnly: el('glUnmeteredOnly'),
    appSearch: el('appSearch'), appCat: el('appCat'), appList: el('appList'),
    dnsProto: el('dnsProto'), dnsPreset: el('dnsPreset'), dnsCustom: el('dnsCustom'), customWrap: el('customWrap'),
    dnsEndpointOut: el('dnsEndpointOut'), dnsMsg: el('dnsMsg'),
    blAds: el('blAds'), blMalware: el('blMalware'), denyInput: el('denyInput'),
    dnsQuery: el('dnsQuery'), dnsTestOut: el('dnsTestOut'),
    tunName: el('tunName'), tunType: el('tunType'), tunEndpoint: el('tunEndpoint'), tunMsg: el('tunMsg'),
  };

  function saveAll() {
    storage.set('rtRules', rules);
    storage.set('rtGlobals', globals);
    storage.set('rtMode', mode);
    storage.set('rtResolver', resolver);
    storage.set('rtDenylist', denylist);
    storage.set('rtDnsLog', dnsLog);
    storage.set('rtTunnels', tunnels);
    storage.set('rtRoutes', routes);
  }

  function filteredApps() {
    const q = $.appSearch.value.trim().toLowerCase();
    const cat = $.appCat.value;
    return APPS.filter(a => (!cat || a.cat === cat) && (!q || (a.name + ' ' + a.cat).toLowerCase().includes(q)));
  }

  function renderApps() {
    const wrap = $.appList;
    wrap.innerHTML = '';
    for (const a of filteredApps()) {
      const blocked = appRule(rules, a.id) === 'block';
      const row = document.createElement('div'); row.className = 'app-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = a.name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${a.cat} · ${a.conns} conns · ${a.domains} domains (seeded)`;
      txt.append(strong, sub);
      const actions = document.createElement('span'); actions.className = 'lib-actions';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'ag-btn ' + (blocked ? 'ag-btn-danger' : 'ag-btn-tonal');
      toggle.textContent = blocked ? '🚫 Blocked — tap to allow' : 'Allowance — tap to block';
      toggle.addEventListener('click', () => {
        rules[a.id] = blocked ? 'allow' : 'block';
        saveAll(); renderApps(); renderMonitor(); renderRoutes();
      });
      actions.appendChild(toggle);
      row.append(txt, actions);
      wrap.appendChild(row);
    }
    el('appEmpty').hidden = filteredApps().length > 0;
    $.blockedStat.textContent = blockedCount(rules);
  }

  function syncGlobalChecks() {
    $.glScreenOff.checked = !!globals.screenOff;
    $.glBackground.checked = !!globals.background;
    $.glMetered.checked = !!globals.metered;
    $.glUnmeteredOnly.checked = !!globals.unmeteredOnly;
  }
  for (const [id, key] of [['glScreenOff', 'screenOff'], ['glBackground', 'background'], ['glMetered', 'metered'], ['glUnmeteredOnly', 'unmeteredOnly']]) {
    el(id).addEventListener('change', (e) => { globals[key] = e.target.checked; saveAll(); toast('Global rule saved (simulation)'); });
  }
  $.modeSel.addEventListener('change', () => { mode = $.modeSel.value; saveAll(); toast('Mode: ' + mode + ' (simulation)'); });
  $.appSearch.addEventListener('input', renderApps);
  $.appCat.addEventListener('change', renderApps);
  el('allowAllBtn').addEventListener('click', () => {
    for (const a of APPS) rules[a.id] = 'allow';
    saveAll(); renderApps(); renderMonitor(); renderRoutes();
    toast('All apps allowed (simulation)');
  });
  el('blockCatBtn').addEventListener('click', () => {
    const cat = $.appCat.value;
    if (!cat) { toast('Pick a category first, then block it'); return; }
    for (const a of APPS) if (a.cat === cat) rules[a.id] = 'block';
    saveAll(); renderApps(); renderMonitor(); renderRoutes();
    toast(cat + ' apps blocked (simulation)');
  });

  // ------------------------------------------------------------ DNS tab
  function refreshEndpoint() {
    resolver.protocol = $.dnsProto.value;
    resolver.preset = $.dnsPreset.value;
    resolver.custom = $.dnsCustom.value.trim();
    $.customWrap.hidden = resolver.preset !== 'custom';
    const r = resolveEndpoint(resolver.preset, resolver.custom, resolver.protocol);
    $.dnsEndpointOut.textContent = r.ok
      ? `endpoint (${resolver.protocol}) = ${r.endpoint}\npreset = ${r.errors.length ? '' : resolver.preset}` + (resolver.preset === 'custom' ? ' (custom)' : ' — Rethink default family')
      : '✗ ' + r.errors.join(' ');
    saveAll();
    return r;
  }
  for (const inp of [$.dnsProto, $.dnsPreset, $.dnsCustom]) {
    inp.addEventListener('input', refreshEndpoint);
    inp.addEventListener('change', refreshEndpoint);
  }
  function renderDenylist() {
    const wrap = el('denyList');
    wrap.innerHTML = '';
    for (const d of denylist) {
      const row = document.createElement('div'); row.className = 'deny-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const b = document.createElement('b'); b.textContent = d;
      txt.appendChild(b);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove domain');
      del.addEventListener('click', () => {
        denylist = denylist.filter(x => x !== d);
        saveAll(); renderDenylist();
      });
      row.append(txt, del);
      wrap.appendChild(row);
    }
    el('denyEmpty').hidden = denylist.length > 0;
  }
  el('denyAddBtn').addEventListener('click', () => {
    const v = normalizeDomain($.denyInput.value);
    if (!isValidDomain(v)) { $.dnsMsg.textContent = 'Enter a valid domain like tracker.example.com.'; $.dnsMsg.classList.remove('ok'); return; }
    if (denylist.includes(v)) { $.dnsMsg.textContent = v + ' is already denylisted.'; $.dnsMsg.classList.remove('ok'); return; }
    denylist.unshift(v);
    $.denyInput.value = '';
    saveAll(); renderDenylist();
    $.dnsMsg.textContent = 'Denylisted: ' + v + ' (covers subdomains too)';
    $.dnsMsg.classList.add('ok');
  });
  function renderDnsLog() {
    const wrap = el('dnsLogList');
    wrap.innerHTML = '';
    for (const q of dnsLog.slice(0, 30)) {
      const row = document.createElement('div'); row.className = 'dnslog-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = q.domain;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${q.protocol} · ${q.answer} · ${q.latencyMs}ms · ${String(q.ts || '').slice(11, 19)}` + (q.reason ? ' · ' + q.reason : '');
      txt.append(strong, sub);
      row.append(txt, badge(q.blocked ? 'BLOCKED' : 'ALLOWED', q.blocked ? 'badge-blocked' : 'badge-allowed'));
      wrap.appendChild(row);
    }
    el('dnsLogEmpty').hidden = dnsLog.length > 0;
  }
  el('dnsTestBtn').addEventListener('click', () => {
    const raw = $.dnsQuery.value;
    if (!isValidDomain(raw)) {
      $.dnsTestOut.textContent = '✗ Not a valid domain: ' + raw;
      return;
    }
    const r = simulateDns(raw, { customList: denylist, useAds: $.blAds.checked, useMalware: $.blMalware.checked, protocol: resolver.protocol });
    dnsLog.unshift({ ts: new Date().toISOString(), ...r });
    if (dnsLog.length > 100) dnsLog = dnsLog.slice(0, 100);
    saveAll();
    renderDnsLog();
    renderMonitor();
    $.dnsTestOut.textContent =
      `query = ${r.domain} (${r.protocol})\nverdict = ${r.blocked ? 'BLOCKED' : 'ALLOWED'}${r.reason ? ' — ' + r.reason : ''}\nanswer = ${r.answer}\nlatency = ${r.latencyMs}ms (simulated)\nendpoint = ${resolveEndpoint(resolver.preset, resolver.custom, resolver.protocol).endpoint}`;
    AG?.device?.haptic?.(r.blocked ? 'error' : 'success');
  });
  el('dnsClearBtn').addEventListener('click', async () => {
    if (!dnsLog.length) return;
    const okClear = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Clear the DNS query log?', message: dnsLog.length + ' entries removed.', ok: 'Clear', destructive: true })
      : confirm('Clear the DNS query log?');
    if (!okClear) return;
    dnsLog = [];
    saveAll(); renderDnsLog(); renderMonitor();
    toast('DNS log cleared');
  });

  // ------------------------------------------------------------ proxifier tab
  function renderTunnels() {
    const wrap = el('tunList');
    wrap.innerHTML = '';
    for (const t of tunnels) {
      const row = document.createElement('div'); row.className = 'tun-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = t.name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${t.type} · ${t.endpoint} · ${t.connected ? 'connected (sim)' : 'disconnected'}`;
      txt.append(strong, sub);
      const actions = document.createElement('span'); actions.className = 'lib-actions';
      const flip = document.createElement('button');
      flip.type = 'button'; flip.className = 'ag-btn ag-btn-tonal';
      flip.textContent = t.connected ? 'Disconnect' : 'Connect';
      flip.addEventListener('click', () => {
        t.connected = !t.connected;
        saveAll(); renderTunnels();
        toast((t.connected ? 'Tunnel connected (sim): ' : 'Tunnel disconnected (sim): ') + t.name);
      });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove tunnel');
      del.addEventListener('click', () => {
        tunnels = tunnels.filter(x => x.id !== t.id);
        for (const k of Object.keys(routes)) if (routes[k] === t.id) delete routes[k];
        saveAll(); renderTunnels(); renderRoutes();
      });
      actions.append(flip, del);
      row.append(txt, actions);
      wrap.appendChild(row);
    }
    el('tunEmpty').hidden = tunnels.length > 0;
  }
  el('tunAddBtn').addEventListener('click', () => {
    const issues = validateTunnel($.tunName.value, $.tunType.value, $.tunEndpoint.value);
    if (issues.length) { $.tunMsg.textContent = issues.join(' '); $.tunMsg.classList.remove('ok'); return; }
    tunnels.unshift({ id: uid('tun'), name: $.tunName.value.trim(), type: $.tunType.value, endpoint: $.tunEndpoint.value.trim(), connected: false });
    $.tunName.value = ''; $.tunEndpoint.value = '';
    saveAll(); renderTunnels(); renderRoutes();
    $.tunMsg.textContent = 'Tunnel added (simulation — no real connection attempted).';
    $.tunMsg.classList.add('ok');
    AG?.device?.haptic?.('success');
  });

  function renderRoutes() {
    const wrap = el('routeList');
    wrap.innerHTML = '';
    for (const a of APPS) {
      const row = document.createElement('div'); row.className = 'route-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = a.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = a.cat;
      txt.append(strong, sub);
      const sel = document.createElement('select'); sel.className = 'ag-input sel';
      const direct = document.createElement('option'); direct.value = ''; direct.textContent = 'Direct (no tunnel)';
      sel.appendChild(direct);
      for (const t of tunnels) {
        const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.appendChild(o);
      }
      sel.value = routes[a.id] || '';
      sel.addEventListener('change', () => {
        if (sel.value) routes[a.id] = sel.value; else delete routes[a.id];
        saveAll();
      });
      row.append(txt, sel);
      wrap.appendChild(row);
    }
  }

  // ------------------------------------------------------------ monitor tab
  function renderMonitor() {
    const s = monitorStats(APPS, rules, dnsLog);
    el('monTotal').textContent = s.totalConns.toLocaleString();
    el('monDns').textContent = s.dnsQueries;
    el('monBlocked').textContent = s.blockedQueries;
    const wrap = el('monList');
    wrap.innerHTML = '';
    const maxConns = Math.max(1, ...APPS.map(a => a.conns));
    const sorted = [...APPS].sort((x, y) => y.conns - x.conns);
    for (const a of sorted) {
      const blocked = appRule(rules, a.id) === 'block';
      const row = document.createElement('div'); row.className = 'mon-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = a.name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${a.conns} conns · ${a.domains} domains · routed via ${routes[a.id] ? (tunnels.find(t => t.id === routes[a.id])?.name || 'tunnel') : 'direct'}`;
      const barWrap = document.createElement('span'); barWrap.className = 'mon-bar-wrap';
      const bar = document.createElement('div'); bar.className = 'mon-bar';
      bar.style.width = Math.max(3, Math.round((a.conns / maxConns) * 100)) + '%';
      barWrap.appendChild(bar);
      txt.append(strong, sub, barWrap);
      row.append(txt, badge(blocked ? 'BLOCKED' : 'ALLOWED', blocked ? 'badge-blocked' : 'badge-allowed'));
      wrap.appendChild(row);
    }
  }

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
      if (currentTab !== 'firewall') { showTab('firewall'); return true; }
      return false;
    });
  }

  globalThis.__rethinkCompanion = {
    APPS, isBlockedDomain, simulateDns, normalizeDomain, isValidDomain,
    resolveEndpoint, validateTunnel, appRule, monitorStats, RESOLVER_PRESETS, CERT_DIGESTS,
    state: () => ({ mode, blockedApps: blockedCount(rules), tunnels: tunnels.length, dnsLog: dnsLog.length, denylist: denylist.length }),
    storedRules: () => rules,
    storedDnsLog: () => dnsLog,
  };

  $.modeSel.value = mode;
  $.dnsProto.value = resolver.protocol || 'doh';
  $.dnsPreset.value = resolver.preset || 'sky';
  $.dnsCustom.value = resolver.custom || '';
  syncGlobalChecks();
  renderApps();
  refreshEndpoint();
  renderDenylist();
  renderDnsLog();
  renderTunnels();
  renderRoutes();
  renderMonitor();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
