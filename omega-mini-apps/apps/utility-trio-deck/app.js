// Utility Trio Deck — three offline companions in one quiet deck:
// (1) Android Monitor 0.1.0 companion: simulated battery/data/accessibility
//     dashboard (sample data, clearly labeled — reads no real device stats).
// (2) Fire TV 4.10.0 companion: remote D-pad simulator with press log,
//     SSDP-style discovery simulation and a sample app grid (no TV contacted).
// (3) AiO Sideloading recommender: the guide matrix encoded as pure logic
//     (TrollStore eligibility exclusions, JIT/push/PC/weekly-refresh rules,
//     blacklist-risk and paid-PPQless fallbacks) from the aio-sideloading
//     skill doc. No URLs/certs invented; no network. Cleaner UI throughout.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

// ------------------------------------------------------------ sideload recommender
export function parseVersion(s) {
  const raw = String(s ?? '').trim();
  const cleaned = raw.replace(/^ios\s*/i, '').trim();
  const m = /^(\d+(?:\.\d+)*)(.*)$/.exec(cleaned);
  if (!m) return { raw, parts: [], beta: false, valid: false };
  const parts = m[1].split('.').map(x => Number(x));
  const suffix = String(m[2] || '').toLowerCase();
  return { raw, parts, beta: /b\d|beta|rc/.test(suffix) || /b\d/i.test(cleaned), valid: parts.length >= 1 && parts.every(n => Number.isFinite(n)) };
}
function cmpParts(a, b) {
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}
/** TrollStore eligibility per the guide's stated exclusions. */
export function trollEligible(versionStr) {
  const v = parseVersion(versionStr);
  if (!v.valid) return { eligible: false, reason: 'unparseable version' };
  const [maj, min = 0, pat = 0] = v.parts;
  if (/14\.0b/i.test(String(versionStr))) return { eligible: false, reason: '14.0b1 is excluded by the guide matrix' };
  if (maj < 14) return { eligible: false, reason: 'below iOS 14 — TrollStore range starts at 14' };
  if (maj === 16 && min === 7) return { eligible: false, reason: '16.7 final is excluded (the guide excepts the 16.7 RC, indistinguishable by number alone)' };
  if (maj === 17 && !(min === 0 && pat === 0)) return { eligible: false, reason: '17.0.1+ is excluded by the guide matrix' };
  if (maj > 17) return { eligible: false, reason: `${maj}.x is past the 17.0.1+ exclusion` };
  return { eligible: true, reason: `iOS ${v.parts.join('.')} is inside the TrollStore-eligible range` };
}
export function recommendSideload(input) {
  const inp = input || {};
  const v = parseVersion(inp.version);
  if (!v.valid) return { ok: false, errors: ['Enter an exact iOS version like 18.7.2 — "latest" is not enough.'] };
  const reasons = [];
  const excluded = [];
  const warnings = [];
  const troll = trollEligible(inp.version);
  let recommendation = '';
  if (troll.eligible) {
    recommendation = 'TrollStore';
    reasons.push(troll.reason + '. The guide\u2019s stance: TrollStore first where eligible.');
    excluded.push({ method: 'Enterprise/NexStore', why: 'unneeded blacklist risk when TrollStore works' });
    excluded.push({ method: 'SideStore/Sideloadly', why: '7-day refresh burden TrollStore avoids' });
    excluded.push({ method: 'Paid PPQless cert', why: 'paying for reliability TrollStore already gives' });
  } else {
    excluded.push({ method: 'TrollStore', why: troll.reason });
    if (inp.needsJIT && inp.acceptsRisk) excluded.push({ method: 'Enterprise/NexStore', why: 'JIT excludes enterprise routes' });
    if (inp.needsPush) excluded.push({ method: 'SideStore (free-cert route)', why: 'push notifications exclude SideStore-only routes' });
    if (!inp.hasPC) {
      excluded.push({ method: 'SideStore-PC', why: 'no PC available' });
      excluded.push({ method: 'Sideloadly', why: 'no PC available' });
    }
    if (!inp.weekly) excluded.push({ method: 'All 7-day methods (SideStore/SideInstaller/Sideloadly)', why: 'no weekly Wi-Fi refresh available — certs expire in 7 days' });
    if (!inp.acceptsRisk) excluded.push({ method: 'Enterprise/NexStore', why: 'blacklist risk not acceptable' });

    if (inp.needsJIT) {
      if (inp.hasPC && inp.weekly) {
        recommendation = 'SideStore (+ JIT via Stikdebug)';
        reasons.push('JIT rules out enterprise, and SideStore routes are the guide\u2019s JIT path when a PC and weekly Wi-Fi refresh exist.');
      } else {
        recommendation = 'SideStore (+ JIT via Stikdebug)';
        warnings.push('Conflict: JIT needs the SideStore route, which needs a PC and weekly Wi-Fi refresh — arrange both or drop JIT.');
        reasons.push('No enterprise fallback can provide JIT, so SideStore remains the recommendation despite the setup needs.');
      }
    } else if (inp.needsPush && inp.acceptsRisk) {
      recommendation = 'Enterprise / NexStore';
      reasons.push('Push excludes SideStore-only routes; with blacklist risk accepted, enterprise/NexStore is the guide\u2019s convenience route (DNS never changes on NexStore).');
    } else if (inp.hasPC && inp.weekly && v.parts[0] <= 13) {
      recommendation = 'Sideloadly';
      reasons.push('PC-based very-old-iOS route per the guide.');
    } else if (inp.hasPC && inp.weekly && !inp.needsPush) {
      recommendation = 'SideStore';
      reasons.push('Reliable free-cert route with weekly Wi-Fi refreshing; use a burner Apple ID.');
    } else if (inp.acceptsRisk) {
      recommendation = 'Enterprise / NexStore';
      reasons.push('No usable PC/weekly-refresh path, and blacklist risk is accepted — enterprise avoids the 7-day churn (Feather/Ksign: airplane-mode DNS cycle).');
    } else {
      recommendation = 'Paid PPQless cert';
      reasons.push('Every free route is excluded by your constraints; the guide\u2019s paid alternative is a PPQless cert (avoid PPQ — banwaves).');
    }
  }
  if (/SideStore|Sideloadly|SideInstaller/.test(recommendation)) {
    warnings.push('Burner Apple ID only for SideStore/Sideloadly routes — free-account sideloading can softban the main account.');
    warnings.push('7-day certificates: refresh on Wi-Fi weekly (not cellular). Limits: 3 apps / 10 App IDs.');
  }
  if (recommendation.startsWith('Enterprise')) {
    warnings.push('Enterprise DNS is load-bearing: never switch to Automatic or another profile/VPN. NexStore never changes DNS.');
    warnings.push('Blacklist: below iOS 27 Omega removes it; on iOS 27+ wait for a fresh cert (usually 1–2/month) or switch method.');
  }
  if (troll.eligible) warnings.push('Stay on the lowest iOS possible if TrollStore is wanted later — updating can permanently lose eligibility.');
  if (inp.m5) warnings.push('M5/A19 Pro: lara bypasses do not apply on those chips (guide exclusion).');
  return { ok: true, recommendation, reasons, excluded, warnings, version: v.parts.join('.') };
}

// ------------------------------------------------------------ monitor simulation
function seededRand(seed) {
  let a = (Math.trunc(Number(seed) || 0) + 1) >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}
export function sampleMonitor(seed) {
  const rnd = seededRand(seed);
  const names = ['Browser (sample)', 'Video (sample)', 'Chat (sample)', 'Maps (sample)', 'Mail (sample)'];
  const apps = names.map(name => ({ name, mb: Math.round(20 + rnd() * 420) }));
  const totalMb = apps.reduce((s, a) => s + a.mb, 0);
  return {
    battery: 48 + Math.floor(rnd() * 50),
    totalMb,
    apps,
    a11y: [
      { name: 'Sample Accessibility Shell (sim)', state: 'Enabled' },
      { name: 'Sample Switch Access (sim)', state: 'Off' },
      { name: 'Screen-share helper (sim)', state: 'Idle' },
    ],
  };
}

// ------------------------------------------------------------ Fire TV simulation
export const TV_DEVICES = [
  { id: 'tv1', name: 'Living Room Fire TV 4K (sample)', ip: '192.168.1.50', via: 'SSDP/DIAL · SecondScreen' },
  { id: 'tv2', name: 'Bedroom Stick (sample)', ip: '192.168.1.51', via: 'SSDP/DIAL · SecondScreen' },
];
export const TV_APPS = ['Sample Stream', 'Sample Music', 'Sample Photos', 'Browser (sample)'];
export const TV_TITLES = ['Sample documentary — ocean stills', 'Sample series S1E4', 'Sample live sports (sim)'];
export function pressRemote(state, btn) {
  const s = { power: true, volume: 40, muted: false, now: '', titleIdx: 0, ...(state || {}) };
  const log = [];
  if (btn === 'power') { s.power = !s.power; log.push(s.power ? 'Power on (sim)' : 'Power off (sim)'); if (!s.power) s.now = ''; }
  else if (!s.power) log.push('Ignored — TV is off (sim)');
  else if (btn === 'ok') { s.now = TV_TITLES[s.titleIdx % TV_TITLES.length]; s.titleIdx++; log.push('OK → ' + s.now); }
  else if (btn === 'home') { s.now = 'Home (sample grid)'; log.push('Home'); }
  else if (btn === 'back') { s.now = s.now ? 'Previous (sample)' : s.now; log.push('Back'); }
  else if (btn === 'volup') { s.volume = Math.min(100, s.volume + 5); s.muted = false; log.push('Volume ' + s.volume); }
  else if (btn === 'voldown') { s.volume = Math.max(0, s.volume - 5); log.push('Volume ' + s.volume); }
  else if (btn === 'mute') { s.muted = !s.muted; log.push(s.muted ? 'Muted' : 'Unmuted'); }
  else if (btn === 'mic') log.push('Voice search (sim) — no microphone is used');
  else if (btn === 'menu') log.push('Menu');
  else if (['up', 'down', 'left', 'right'].includes(btn)) log.push('D-pad ' + btn);
  else log.push(btn);
  return { state: s, entries: log };
}
export function launchTvApp(state, appName) {
  const s = { power: true, volume: 40, muted: false, now: '', titleIdx: 0, ...(state || {}) };
  if (!s.power) s.power = true;
  s.now = '▶ ' + appName + ' (sample)';
  return s;
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
function badge(text, cls) {
  const b = document.createElement('span');
  b.className = 'ag-badge ' + (cls || 'badge-soft');
  b.textContent = text;
  return b;
}
function fmtMb(mb) { return mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : Math.round(mb) + ' MB'; }

function init() {
  let mon = storage.get('utdMon', { seed: 7, share: false }) || { seed: 7, share: false };
  let tv = storage.get('utdTv', null) || { power: true, volume: 40, muted: false, now: '', titleIdx: 0, deviceId: '', log: [] };
  let currentTab = 'monitor';

  function saveMon() { storage.set('utdMon', mon); }
  function saveTv() { storage.set('utdTv', tv); }

  function renderMonitor() {
    const s = sampleMonitor(mon.seed);
    el('monBattery').textContent = s.battery + '%';
    el('monBattBar').style.width = s.battery + '%';
    el('monData').textContent = fmtMb(s.totalMb);
    el('monShare').textContent = mon.share ? 'ON (sim)' : 'Off';
    const wrap = el('monApps');
    wrap.innerHTML = '';
    const max = Math.max(1, ...s.apps.map(a => a.mb));
    for (const a of [...s.apps].sort((x, y) => y.mb - x.mb)) {
      const row = document.createElement('div'); row.className = 'usage-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = a.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = fmtMb(a.mb);
      const barWrap = document.createElement('span'); barWrap.className = 'usage-bar-wrap';
      const bar = document.createElement('div'); bar.className = 'usage-bar';
      bar.style.width = Math.max(4, Math.round((a.mb / max) * 100)) + '%';
      txt.append(strong, sub, barWrap);
      barWrap.appendChild(bar);
      row.appendChild(txt);
      wrap.appendChild(row);
    }
    const aw = el('monA11y');
    aw.innerHTML = '';
    for (const x of s.a11y) {
      const row = document.createElement('div'); row.className = 'a11y-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = x.name;
      txt.appendChild(strong);
      row.append(txt, badge(x.state, x.state === 'Enabled' ? 'badge-on' : 'badge-soft'));
      aw.appendChild(row);
    }
  }
  el('monRefreshBtn').addEventListener('click', () => {
    mon.seed = (Math.trunc(mon.seed) || 0) + 1 + Math.floor(Math.random() * 3);
    saveMon(); renderMonitor();
    el('monMsg').textContent = 'Sample data refreshed (seed ' + mon.seed + ') — still fictional, still local.';
    AG?.device?.haptic?.('selection');
  });
  el('monShareBtn').addEventListener('click', () => {
    mon.share = !mon.share;
    saveMon(); renderMonitor();
    el('monMsg').textContent = mon.share ? 'Screen share ON (simulated only — nothing is captured).' : 'Screen share off.';
    toast(mon.share ? 'Share on (sim)' : 'Share off');
  });

  function renderTvNow() {
    el('tvNow').textContent = !tv.power ? 'TV is off (sim) — press ⏻' : (tv.now || 'Nothing playing — press OK or pick an app.');
  }
  function renderTvLog() {
    const wrap = el('tvLog');
    wrap.innerHTML = '';
    for (const e of (tv.log || []).slice(0, 15)) {
      const row = document.createElement('div'); row.className = 'press-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      txt.textContent = `${String(e.ts || '').slice(11, 19)}  ${e.btn} — ${e.note}`;
      row.appendChild(txt);
      wrap.appendChild(row);
    }
    el('tvLogEmpty').hidden = (tv.log || []).length > 0;
  }
  function renderTvDevices() {
    const wrap = el('tvDevices');
    wrap.innerHTML = '';
    for (const d of TV_DEVICES) {
      const row = document.createElement('div'); row.className = 'tvdev-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = d.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = `${d.ip} · ${d.via}`;
      txt.append(strong, sub);
      const sel = document.createElement('button');
      sel.type = 'button'; sel.className = 'ag-btn ' + (tv.deviceId === d.id ? '' : 'ag-btn-tonal');
      sel.textContent = tv.deviceId === d.id ? '● Paired (sim)' : 'Pair (sim)';
      sel.addEventListener('click', () => {
        tv.deviceId = d.id;
        saveTv(); renderTvDevices();
        el('tvMsg').textContent = 'Paired (simulated) with ' + d.name + ' — presses log locally only.';
        AG?.device?.haptic?.('success');
      });
      row.append(txt, sel);
      wrap.appendChild(row);
    }
  }
  el('tvScanBtn').addEventListener('click', () => {
    renderTvDevices();
    el('tvMsg').textContent = 'Discovery (simulated SSDP): 2 sample devices found.';
    el('tvDevNote').textContent = 'Sample devices on a fictional 192.168.1.0/24 — real scans use SSDP/DIAL + SecondScreen pairing codes.';
    AG?.device?.haptic?.('selection');
  });
  document.querySelectorAll('.dpad-btn, .dpad-ok').forEach(btn => {
    btn.addEventListener('click', () => {
      const r = pressRemote(tv, btn.dataset.btn);
      tv = { ...tv, ...r.state };
      const ts = new Date().toISOString();
      for (const note of r.entries) tv.log.unshift({ ts, btn: btn.dataset.btn, note });
      if (tv.log.length > 20) tv.log = tv.log.slice(0, 20);
      saveTv();
      renderTvNow(); renderTvLog();
      el('tvMsg').textContent = r.entries.join(' · ');
      AG?.device?.haptic?.('selection');
    });
  });
  function renderTvApps() {
    const wrap = el('tvApps');
    wrap.innerHTML = '';
    for (const name of TV_APPS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ag-btn ag-btn-tonal'; b.textContent = '▶ ' + name;
      b.addEventListener('click', () => {
        tv = { ...tv, ...launchTvApp(tv, name) };
        tv.log.unshift({ ts: new Date().toISOString(), btn: 'launch', note: 'Launched ' + name + ' (sim)' });
        if (tv.log.length > 20) tv.log = tv.log.slice(0, 20);
        saveTv(); renderTvNow(); renderTvLog();
      });
      wrap.appendChild(b);
    }
  }

  const VER_CHIPS = ['16.6.1', '16.7', '17.0.1', '18.7.2', '26.0.1', '27.0'];
  function renderVerChips() {
    const wrap = el('verChips');
    wrap.innerHTML = '';
    for (const v of VER_CHIPS) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ag-btn ag-btn-tonal'; b.textContent = v;
      b.addEventListener('click', () => {
        el('iosVersion').value = v;
        AG?.device?.haptic?.('selection');
      });
      wrap.appendChild(b);
    }
  }
  el('slRecommendBtn').addEventListener('click', () => {
    const input = {
      version: el('iosVersion').value,
      hasPC: el('slPC').checked, needsJIT: el('slJIT').checked, needsPush: el('slPush').checked,
      weekly: el('slWeekly').checked, acceptsRisk: el('slRisk').checked, m5: el('slM5').checked,
    };
    const r = recommendSideload(input);
    const msg = el('slMsg');
    if (!r.ok) {
      el('slOut').textContent = '✗ ' + r.errors.join(' ');
      msg.textContent = r.errors.join(' ');
      msg.classList.remove('ok');
      return;
    }
    let out = `RECOMMENDATION: ${r.recommendation}\nversion = iOS ${r.version}\n\nWhy:\n`;
    for (const x of r.reasons) out += '- ' + x + '\n';
    if (r.excluded.length) { out += '\nRuled out:\n'; for (const x of r.excluded) out += `- ${x.method}: ${x.why}\n`; }
    if (r.warnings.length) { out += '\nWarnings:\n'; for (const x of r.warnings) out += `- ${x}\n`; }
    el('slOut').textContent = out.trim();
    msg.textContent = 'Recommendation computed locally from the guide matrix.';
    msg.classList.add('ok');
    AG?.device?.haptic?.('success');
  });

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
      if (currentTab !== 'monitor') { showTab('monitor'); return true; }
      return false;
    });
  }

  globalThis.__utilityTrioDeck = {
    recommendSideload, parseVersion, trollEligible, sampleMonitor,
    pressRemote, launchTvApp, TV_DEVICES, TV_APPS, TV_TITLES,
    state: () => ({ monitorSeed: mon.seed, share: mon.share, tvPower: tv.power, pressCount: (tv.log || []).length }),
    storedTv: () => tv,
  };

  renderMonitor();
  renderTvNow();
  renderTvLog();
  renderTvApps();
  renderVerChips();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
