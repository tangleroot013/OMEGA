// Orbot Companion — quiet companion deck for Orbot 17.9.9-RC-2
// (Tor 0.4.9.18.1; measured from the APK: libtor core, Go IPtProxy transports
// obfs4/snowflake/meek_lite, Shadowsocks + hev-socks5-tunnel for VPN mode,
// GeoIP assets, per-country DNS assets, MLKit barcode models for bridge QR).
// This deck simulates the control surface locally: start/bootstrap state,
// bridge-line parsing, per-app VPN routing decisions and a torrc builder.
// No tor process, no sockets, no permissions. Cleaner UI by design.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const TRANSPORTS = [
  { id: 'obfs4', name: 'obfs4', desc: 'Obfuscated bridge transport — usually the most reliable on mobile networks.', reliability: 'High' },
  { id: 'snowflake', name: 'Snowflake', desc: 'Browser-proxy volunteer network (WebRTC) — needs a reachable Snowflake proxy; this phone can also volunteer as one.', reliability: 'Variable' },
  { id: 'meek_lite', name: 'meek (meek_lite)', desc: 'Domain-fronted transport via CDN — slower and more conspicuous than obfs4.', reliability: 'Low' },
];
export const SAMPLE_BRIDGE = 'obfs4 192.0.2.10:443 0123456789ABCDEF0123456789ABCDEF01234567 cert=c2FtcGxlLWNlcnQtZmluZ2VycHJpbnQ iat-mode=0';
export const SAMPLE_CIRCUIT = [
  'Guard  (sample) 203.0.113.7  AS64500 Sample ISP · uptime 41d',
  'Middle (sample) 198.51.100.23 AS64501 Sample Hosting · uptime 96d',
  'Exit   (sample) 192.0.2.44   AS64502 Sample Exit · uptime 12d',
  '',
  'All nodes fictional — drawn only after simulated bootstrap hits 100%.',
].join('\n');
export const SAMPLE_APPS = [
  { id: 'firefox', name: 'Firefox' }, { id: 'telegram', name: 'Telegram' },
  { id: 'whatsapp', name: 'WhatsApp' }, { id: 'youtube', name: 'YouTube (sample)' },
  { id: 'maps', name: 'Maps (sample)' }, { id: 'mail', name: 'Mail (sample)' },
];
export const GUIDE_CHECKS = [
  { id: 'torcheck', label: 'check.torproject.org says you are using Tor' },
  { id: 'exitip', label: 'IP check shows the Tor exit, not your ISP address' },
  { id: 'dnsleak', label: 'DNS leak test shows chosen resolvers, not the carrier’s' },
  { id: 'vpnslot', label: 'Only one VPN app owns the Android VPN slot' },
  { id: 'appsroute', label: 'Selected apps actually route (test one non-browser app)' },
];
export const ROUTE_MODES = ['selected', 'everything', 'nothing'];

export function parseBridgeLine(line) {
  const raw = String(line ?? '').trim();
  const issues = [];
  if (!raw) return { ok: false, transport: '', issues: ['Bridge line is empty.'] };
  const tokens = raw.split(/\s+/);
  const transport = tokens[0].toLowerCase();
  const known = ['obfs4', 'snowflake', 'meek_lite', 'meek', 'scramblesuit'];
  if (!known.includes(transport)) issues.push('Unknown transport "' + tokens[0] + '" — expected obfs4, snowflake or meek_lite.');
  let host = '', port = null, fingerprint = '';
  const params = {};
  for (const tok of tokens.slice(1)) {
    const hp = /^([^:\s]+):(\d{1,5})$/.exec(tok);
    if (hp && !host && !/^[0-9a-fA-F]{40}$/.test(tok)) { host = hp[1]; port = Number(hp[2]); continue; }
    if (/^[0-9a-fA-F]{40}$/.test(tok) && !fingerprint) { fingerprint = tok.toUpperCase(); continue; }
    const eqAt = tok.indexOf('=');
    if (eqAt > 0) { params[tok.slice(0, eqAt)] = tok.slice(eqAt + 1); continue; }
    if (!host) host = tok;
  }
  if (transport === 'obfs4') {
    if (!host) issues.push('obfs4 lines need an address host:port as the second token.');
    if (port === null) issues.push('obfs4 port missing or invalid.');
    if (!fingerprint) issues.push('obfs4 fingerprint (40 hex chars) missing — bridge identity unverified.');
    if (!params.cert) issues.push('obfs4 cert= parameter missing — the bridge will likely refuse the handshake.');
  }
  return { ok: issues.length === 0, transport, host, port, fingerprint, params, issues, raw };
}
function validPort(v) {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && String(v).trim() !== '' && n >= 0 && n <= 65535 ? n : null;
}
export function buildTorrc(opts) {
  const o = opts || {};
  const issues = [];
  const socks = validPort(o.socksPort);
  const dns = validPort(o.dnsPort);
  const trans = validPort(o.transPort);
  if (socks === null) issues.push('SOCKS5 port must be 0–65535.');
  if (dns === null) issues.push('DNSPort must be 0–65535.');
  if (trans === null) issues.push('TransPort must be 0–65535.');
  const lines = [];
  if (socks !== null) lines.push('SocksPort 127.0.0.1:' + socks);
  if (dns !== null) lines.push('DNSPort 127.0.0.1:' + dns);
  if (trans !== null) lines.push('TransPort 127.0.0.1:' + trans);
  const bridges = (o.bridges || []).map(x => String(x || '').trim()).filter(Boolean);
  if (o.useBridges) {
    lines.push('UseBridges 1');
    if (!bridges.length) issues.push('UseBridges is on but no bridge lines were added.');
    for (const b of bridges) lines.push('Bridge ' + b);
  }
  if (o.strict) lines.push('StrictNodes 1');
  for (const rawLine of String(o.extra || '').split('\n')) {
    const l = rawLine.trim();
    if (l && !l.startsWith('#')) lines.push(l);
  }
  return { ok: issues.length === 0, text: lines.join('\n') + '\n', issues, lines: lines.length };
}
export function routingDecision(appId, mode, selected) {
  if (mode === 'everything') return true;
  if (mode === 'nothing') return false;
  const list = Array.isArray(selected) ? selected : [];
  return list.includes(appId);
}
export function nextBootstrap(pct, step) {
  const cur = Math.max(0, Math.min(100, Math.trunc(Number(pct) || 0)));
  const next = Math.max(0, Math.min(100, cur + Math.max(0, Math.trunc(Number(step) || 0))));
  return next;
}
export function bootstrapLabel(pct, running) {
  if (!running) return 'Stopped';
  if (pct >= 100) return 'Bootstrapped (sim)';
  if (pct > 0) return 'Bootstrapping (sim)';
  return 'Starting (sim)';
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
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'badge-soft');
  b.textContent = text;
  return b;
}

function init() {
  let state = storage.get('orbotState', null) || { running: false, pct: 0, socksPort: '9050', dnsPort: '5400', transPort: '9040' };
  let bridges = storage.get('orbotBridges', []) || [];
  let route = storage.get('orbotRoute', { mode: 'selected', selected: ['firefox'] }) || { mode: 'selected', selected: [] };
  let guideChecks = storage.get('orbotGuideChecks', {}) || {};
  let timer = null;
  let currentTab = 'control';

  function saveState() { storage.set('orbotState', state); }
  function saveBridges() { storage.set('orbotBridges', bridges); }
  function saveRoute() { storage.set('orbotRoute', route); }

  function renderTor() {
    el('torState').textContent = bootstrapLabel(state.pct, state.running);
    el('torPct').textContent = state.pct + '%';
    el('torBar').style.width = state.pct + '%';
    el('torToggleBtn').textContent = state.running ? '⏹ Stop Tor (sim)' : '▶ Start Tor (sim)';
    el('torMsg').textContent = !state.running
      ? `Tor is stopped (simulation) at ${state.pct}% bootstrap.`
      : state.pct >= 100
        ? 'Bootstrapped (simulated) — sample circuit below. Real check: check.torproject.org.'
        : `Bootstrapping (simulated)… ${state.pct}% — watch it climb or tap Step.`;
    el('circuitOut').textContent = state.pct >= 100 ? SAMPLE_CIRCUIT : 'Start Tor (sim) to draw a sample circuit.';
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function maybeStartTimer() {
    stopTimer();
    if (state.running && state.pct < 100) {
      timer = setInterval(() => {
        state.pct = nextBootstrap(state.pct, 9);
        if (state.pct >= 100) { stopTimer(); AG?.device?.haptic?.('success'); }
        saveState(); renderTor();
      }, 800);
    }
  }
  el('torToggleBtn').addEventListener('click', () => {
    state.running = !state.running;
    if (!state.running) { stopTimer(); }
    else maybeStartTimer();
    saveState(); renderTor();
    toast(state.running ? 'Tor starting (simulated)' : 'Tor stopped (simulated)');
  });
  el('torStepBtn').addEventListener('click', () => {
    if (!state.running) { toast('Start Tor first (simulated)'); return; }
    state.pct = nextBootstrap(state.pct, 17);
    if (state.pct >= 100) stopTimer();
    saveState(); renderTor();
  });
  for (const id of ['socksPort', 'dnsPort', 'transPort']) {
    el(id).addEventListener('input', (e) => {
      state[id] = e.target.value;
      saveState(); renderTorrc();
    });
  }

  function renderTransports() {
    const wrap = el('transportList');
    wrap.innerHTML = '';
    for (const t of TRANSPORTS) {
      const row = document.createElement('div'); row.className = 't-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = t.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = t.desc;
      txt.append(nm, sub);
      row.append(txt, badge(t.reliability, t.reliability === 'High' ? 'badge-on' : 'badge-soft'));
      wrap.appendChild(row);
    }
    for (const b of bridges) {
      const row = document.createElement('div'); row.className = 't-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = 'Saved bridge';
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = b;
      txt.append(nm, sub);
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger icon-btn'; del.textContent = '✕';
      del.setAttribute('aria-label', 'Remove bridge line');
      del.addEventListener('click', () => {
        bridges = bridges.filter(x => x !== b);
        saveBridges(); renderTorrc();
      });
      row.append(txt, del);
      wrap.appendChild(row);
    }
  }

  function renderTorrc() {
    const r = buildTorrc({
      socksPort: state.socksPort, dnsPort: state.dnsPort, transPort: state.transPort,
      useBridges: el('torrcBridges').checked,
      strict: el('torrcStrict').checked,
      bridges,
      extra: el('torrcExtra').value,
    });
    el('torrcOut').textContent = r.text;
    el('torrcMsg').textContent = r.issues.length ? '⚠ ' + r.issues.join(' ') : '';
    el('torrcMsg').classList.toggle('ok', r.issues.length === 0);
    return r;
  }
  el('torrcBridges').addEventListener('change', renderTorrc);
  el('torrcStrict').addEventListener('change', renderTorrc);
  el('torrcExtra').addEventListener('input', renderTorrc);
  el('snowHost').addEventListener('change', (e) => {
    toast(e.target.checked ? 'Snowflake volunteer noted (simulation preference only)' : 'Snowflake volunteer off (simulation)');
  });
  el('copyTorrcBtn').addEventListener('click', () => copyText(el('torrcOut').textContent, 'torrc copied'));

  el('bridgeParseBtn').addEventListener('click', () => {
    const p = parseBridgeLine(el('bridgeInput').value);
    const msg = el('bridgeMsg');
    if (!p.ok) {
      el('bridgeOut').textContent = '✗ ' + p.issues.join('\n✗ ') + (p.transport ? `\ntransport = ${p.transport}` : '');
      msg.textContent = 'Fix the issues above.';
      msg.classList.remove('ok');
      return;
    }
    el('bridgeOut').textContent =
      `transport = ${p.transport}\naddress = ${p.host}:${p.port}` +
      (p.fingerprint ? `\nfingerprint = ${p.fingerprint}` : '') +
      (Object.keys(p.params).length ? `\nparams = ${JSON.stringify(p.params)}` : '');
    if (!bridges.includes(p.raw)) {
      bridges.push(p.raw);
      saveBridges();
      renderTransports();
      renderTorrc();
      msg.textContent = 'Parsed and saved to the torrc bridge list.';
    } else msg.textContent = 'Already in your saved bridges.';
    msg.classList.add('ok');
    AG?.device?.haptic?.('success');
  });
  el('bridgeSampleBtn').addEventListener('click', () => {
    el('bridgeInput').value = SAMPLE_BRIDGE;
    el('bridgeParseBtn').click();
  });

  function renderRouteApps() {
    const wrap = el('routeAppList');
    wrap.innerHTML = '';
    for (const a of SAMPLE_APPS) {
      const row = document.createElement('label'); row.className = 'app-row';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = (route.selected || []).includes(a.id);
      box.addEventListener('change', () => {
        const set = new Set(route.selected || []);
        if (box.checked) set.add(a.id); else set.delete(a.id);
        route.selected = [...set];
        saveRoute(); renderRoutePreview();
      });
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = a.name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = routingDecision(a.id, route.mode, route.selected || []) ? 'through Tor (sim)' : 'direct (sim)';
      txt.append(nm, sub);
      row.append(box, txt);
      wrap.appendChild(row);
    }
    renderRoutePreview();
  }
  function renderRoutePreview() {
    const lines = [`mode = ${route.mode}`];
    for (const a of SAMPLE_APPS) {
      lines.push(`${a.name}: ${routingDecision(a.id, route.mode, route.selected || []) ? 'TOR' : 'DIRECT'}`);
    }
    el('routePreview').textContent = lines.join('\n');
    // refresh sublabels
    document.querySelectorAll('#routeAppList .app-row').forEach((row, i) => {
      const a = SAMPLE_APPS[i];
      const sub = row.querySelector('.sub');
      if (sub && a) sub.textContent = routingDecision(a.id, route.mode, route.selected || []) ? 'through Tor (sim)' : 'direct (sim)';
    });
  }
  el('routeMode').addEventListener('change', (e) => {
    route.mode = e.target.value;
    saveRoute(); renderRouteApps();
  });

  function renderGuideChecks() {
    const wrap = el('guideChecks');
    wrap.innerHTML = '';
    for (const c of GUIDE_CHECKS) {
      const row = document.createElement('label'); row.className = 'guide-row';
      const box = document.createElement('input');
      box.type = 'checkbox'; box.checked = !!guideChecks[c.id];
      box.addEventListener('change', () => {
        guideChecks[c.id] = box.checked;
        storage.set('orbotGuideChecks', guideChecks);
        if (box.checked) AG?.device?.haptic?.('success');
      });
      const txt = document.createElement('span'); txt.className = 'txt'; txt.textContent = c.label;
      row.append(box, txt);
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
      if (currentTab !== 'control') { showTab('control'); return true; }
      return false;
    });
  }

  globalThis.__orbotCompanion = {
    TRANSPORTS, parseBridgeLine, buildTorrc, routingDecision, nextBootstrap, bootstrapLabel,
    SAMPLE_BRIDGE, SAMPLE_APPS,
    state: () => ({ running: state.running, pct: state.pct, bridges: bridges.length, mode: route.mode }),
    storedBridges: () => bridges,
  };

  el('socksPort').value = state.socksPort;
  el('dnsPort').value = state.dnsPort;
  el('transPort').value = state.transPort;
  el('routeMode').value = route.mode || 'selected';
  renderTor();
  renderTransports();
  renderTorrc();
  renderRouteApps();
  renderGuideChecks();
  maybeStartTimer();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
