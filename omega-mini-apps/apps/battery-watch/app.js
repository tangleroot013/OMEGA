// Battery Watch — samples AntiGem.device.status() while the app is open,
// records charge/discharge sessions between samples, and estimates rates.
// Deep Shizuku counters (charge µAh, doze drain, temperature) are not
// available to a WebView app and are not claimed here.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const SAMPLE_GAP_MS = 5 * 60 * 1000;

export function normalizeLevel(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const pct = n <= 1 ? n * 100 : n;
  return Math.min(100, Math.max(0, Math.round(pct)));
}
export function normalizeBattery(raw) {
  const b = (raw && raw.battery) || raw || {};
  const levelPct = normalizeLevel(b.level);
  if (levelPct === null) return null;
  return { levelPct, charging: !!b.charging, saver: !!b.saver };
}
export function shouldSample(prev, next, at) {
  if (!prev) return true;
  if (prev.levelPct !== next.levelPct || prev.charging !== next.charging || prev.saver !== next.saver) return true;
  return at - prev.at >= SAMPLE_GAP_MS;
}
export function maybeAppend(samples, next, at, force) {
  const prev = samples.length ? samples[samples.length - 1] : null;
  const sample = { at, levelPct: next.levelPct, charging: next.charging, saver: next.saver };
  let added = false;
  if (!prev) added = true;
  else if (force) added = prev.levelPct !== next.levelPct || prev.charging !== next.charging || prev.saver !== next.saver || at - prev.at >= 60000;
  else added = shouldSample(prev, next, at);
  if (!added) return { samples, sample: prev, added: false };
  return { samples: [...samples, sample].slice(-1000), sample, added: true };
}
export function buildSessions(samplesIn) {
  const samples = (samplesIn || []).slice().sort(function (a, b) { return a.at - b.at; });
  const sessions = [];
  for (const s of samples) {
    const last = sessions[sessions.length - 1];
    if (last && last.charging === s.charging) {
      last.endAt = s.at; last.endLevel = s.levelPct;
    } else {
      sessions.push({ type: s.charging ? 'charging' : 'discharging', charging: s.charging, startAt: s.at, endAt: s.at, startLevel: s.levelPct, endLevel: s.levelPct });
    }
  }
  for (const s of sessions) {
    s.deltaPct = s.endLevel - s.startLevel;
    s.durationMin = Math.round(((s.endAt - s.startAt) / 60000) * 10) / 10;
    s.ratePerHour = s.durationMin > 0 ? Math.round(Math.abs(s.deltaPct) / (s.durationMin / 60) * 10) / 10 : null;
  }
  return sessions;
}
export function latestRate(samples) {
  const sessions = buildSessions(samples);
  const last = sessions[sessions.length - 1];
  if (!last || last.ratePerHour === null) return null;
  return { type: last.type, charging: last.charging, ratePerHour: last.ratePerHour, deltaPct: last.deltaPct, durationMin: last.durationMin, sessionStartLevel: last.startLevel };
}
export function estimateEta(samples) {
  const list = (samples || []).slice().sort(function (a, b) { return a.at - b.at; });
  const last = list[list.length - 1];
  const rate = latestRate(list);
  if (!last || !rate || !rate.ratePerHour) return null;
  const remaining = rate.charging ? 100 - last.levelPct : last.levelPct;
  if (remaining <= 0) return { kind: rate.charging ? 'full' : 'empty', hours: 0 };
  return { kind: rate.charging ? 'full' : 'empty', hours: Math.round((remaining / rate.ratePerHour) * 10) / 10 };
}
export function chartPoints(samplesIn, width, height, pad) {
  const samples = (samplesIn || []).slice().sort(function (a, b) { return a.at - b.at; });
  if (samples.length < 2) return [];
  const p = pad || 8;
  const t0 = samples[0].at, t1 = samples[samples.length - 1].at;
  const span = Math.max(1, t1 - t0);
  return samples.map(function (s) {
    return {
      x: p + ((s.at - t0) / span) * (width - 2 * p),
      y: height - p - (s.levelPct / 100) * (height - 2 * p),
      levelPct: s.levelPct,
      charging: s.charging,
      at: s.at,
    };
  });
}
export function formatDurationHours(h) {
  if (h === null || h === undefined || !Number.isFinite(h)) return '—';
  if (h <= 0) return '0m';
  const mins = Math.round(h * 60);
  if (mins < 60) return mins + 'm';
  const hh = Math.floor(mins / 60), mm = mins % 60;
  return mm ? hh + 'h ' + mm + 'm' : hh + 'h';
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
function fmtTime(ts) { return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }

function init() {
  let samples = storage.get('battery.samples', []) || [];
  let settings = Object.assign({ threshold: 20, warn: true }, storage.get('battery.settings', {}) || {});
  let currentTab = 'now';
  let display = samples.length ? samples[samples.length - 1] : null;

  const chart = el('chart');
  const cctx = chart.getContext('2d');

  function saveSamples() { storage.set('battery.samples', samples.slice(-1000)); }
  function saveSettings() { storage.set('battery.settings', settings); }

  async function readStatus() {
    if (!AG || !AG.device || !AG.device.status) return null;
    try {
      const raw = await AG.device.status();
      return normalizeBattery(raw);
    } catch (e) { return null; }
  }

  function renderNow() {
    const cur = display;
    el('levelBig').textContent = cur ? cur.levelPct + '%' : '—';
    el('stateLine').textContent = cur
      ? (cur.charging ? '⚡ Charging' : 'Discharging') + (cur.saver ? ' · Battery saver ON' : '')
      : 'Checking battery…';
    el('sampleMeta').textContent = cur
      ? 'Last sample ' + fmtTime(cur.at) + ' · ' + samples.length + ' samples recorded'
      : 'No samples yet — tap Check now.';
    const fill = el('levelBarFill');
    fill.style.setProperty('--value', (cur ? cur.levelPct : 0) + '%');
    const bf = el('batteryFill');
    bf.style.width = (cur ? cur.levelPct : 0) + '%';
    bf.classList.toggle('low', !!cur && cur.levelPct <= settings.threshold && !cur.charging);
    el('boltIcon').hidden = !(cur && cur.charging);
    el('lowBanner').hidden = !(settings.warn && cur && !cur.charging && cur.levelPct <= settings.threshold);

    const rate = latestRate(samples);
    el('rateVal').textContent = rate ? rate.ratePerHour + '%/h' : '—';
    el('rateSub').textContent = rate ? (rate.charging ? 'charging' : 'discharging') + ' over ' + rate.durationMin + ' min' : 'needs 2+ samples in one state';
    const eta = estimateEta(samples);
    el('etaLabel').textContent = eta ? (eta.kind === 'full' ? 'Time to full' : 'Time to empty') : 'Estimate';
    el('etaVal').textContent = eta ? formatDurationHours(eta.hours) : '—';
    el('etaSub').textContent = eta ? 'at current ' + (rate ? rate.ratePerHour + '%/h' : '') : 'needs a measurable rate';
    el('saverVal').textContent = cur ? (cur.saver ? 'ON' : 'Off') : '—';
    el('saverSub').textContent = cur && cur.saver ? 'saver active at last sample' : '';
    drawChart();
  }
  function drawChart() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const wCss = chart.clientWidth || 300;
    const hCss = chart.clientHeight || 170;
    chart.width = Math.round(wCss * dpr);
    chart.height = Math.round(hCss * dpr);
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.documentElement);
    const grid = cs.getPropertyValue('--ag-outline-variant').trim() || '#888';
    const ink = cs.getPropertyValue('--ag-on-surface-variant').trim() || '#888';
    cctx.clearRect(0, 0, wCss, hCss);
    cctx.strokeStyle = grid;
    cctx.fillStyle = ink;
    cctx.lineWidth = 1;
    cctx.font = '10px system-ui, sans-serif';
    for (const pct of [0, 25, 50, 75, 100]) {
      const y = 8 + (100 - pct) / 100 * (hCss - 16);
      cctx.beginPath(); cctx.moveTo(8, y); cctx.lineTo(wCss - 8, y); cctx.stroke();
      cctx.fillText(pct + '%', 10, Math.max(10, y - 2));
    }
    const pts = chartPoints(samples, wCss, hCss, 14);
    if (pts.length < 2) {
      cctx.fillText(samples.length ? 'One sample so far — check again later to draw the trend.' : 'No samples yet.', 12, hCss / 2);
      return;
    }
    for (let i = 1; i < pts.length; i++) {
      cctx.strokeStyle = pts[i].charging ? '#43A047' : '#0B6FA4';
      cctx.lineWidth = 2.5;
      cctx.beginPath();
      cctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      cctx.lineTo(pts[i].x, pts[i].y);
      cctx.stroke();
    }
    const last = pts[pts.length - 1];
    cctx.fillStyle = last.charging ? '#43A047' : '#0B6FA4';
    cctx.beginPath(); cctx.arc(last.x, last.y, 4, 0, Math.PI * 2); cctx.fill();
  }

  function renderSessions() {
    const wrap = el('sessionList');
    wrap.innerHTML = '';
    const sessions = buildSessions(samples).slice().reverse();
    el('sessionEmpty').hidden = sessions.length > 0;
    for (const s of sessions) {
      const card = elem('div', 'ag-card ag-card-outlined session-card');
      const head = elem('div', 'session-head');
      const title = elem('span', 'session-title', (s.charging ? '⚡ Charging' : '🔋 Discharging') + ' · ' + s.startLevel + '% → ' + s.endLevel + '%' + (s.deltaPct > 0 ? ' (+' + s.deltaPct + '%)' : s.deltaPct < 0 ? ' (' + s.deltaPct + '%)' : ''));
      const badge = elem('span', 'ag-badge ' + (s.charging ? 'st-charging' : 'st-discharging'), s.type);
      head.append(title, badge);
      const meta = elem('p', 'ag-caption ag-muted session-meta',
        fmtTime(s.startAt) + ' → ' + fmtTime(s.endAt) + ' · ' + s.durationMin + ' min' + (s.ratePerHour !== null ? ' · ' + s.ratePerHour + '%/h' : ' · rate needs a second sample'));
      card.append(head, meta);
      wrap.appendChild(card);
    }
  }
  function renderHistory() {
    const wrap = el('sampleList');
    wrap.innerHTML = '';
    const items = samples.slice().reverse();
    el('sampleEmpty').hidden = items.length > 0;
    el('historyStats').textContent = samples.length
      ? samples.length + ' samples · first ' + fmtTime(samples[0].at) + ' · last ' + fmtTime(samples[samples.length - 1].at)
      : '';
    for (const s of items) {
      const card = elem('div', 'ag-card ag-card-outlined sample-card');
      const head = elem('div', 'sample-head');
      const title = elem('span', 'sample-title', s.levelPct + '%' + (s.charging ? ' ⚡' : '') + (s.saver ? ' · saver' : ''));
      head.append(title, elem('span', 'ag-badge ' + (s.charging ? 'st-charging' : 'st-discharging'), s.charging ? 'charging' : 'discharging'));
      const meta = elem('p', 'ag-caption ag-muted sample-meta', fmtTime(s.at));
      card.append(head, meta);
      wrap.appendChild(card);
    }
  }
  function renderAll() { renderNow(); renderSessions(); renderHistory(); }

  async function checkNow(force) {
    const msgEl = el('checkMsg');
    const st = await readStatus();
    if (!st) {
      msgEl.textContent = AG ? 'Battery status unavailable right now.' : 'Battery status needs the AntiGem app (device.status).';
      msgEl.classList.remove('ok');
      return null;
    }
    display = { ...st, at: Date.now() };
    const res = maybeAppend(samples, st, display.at, !!force);
    samples = res.samples;
    display = res.sample || display;
    if (res.added) saveSamples();
    renderAll();
    msgEl.textContent = res.added ? 'Sample recorded: ' + display.levelPct + '% ' + (display.charging ? '(charging)' : '') : 'No change since last sample — display refreshed.';
    msgEl.classList.add('ok');
    return display;
  }
  el('checkNowBtn').addEventListener('click', function () { checkNow(true); });
  el('resampleBtn').addEventListener('click', function () { checkNow(true); });
  el('refreshBtn').addEventListener('click', async function () {
    const st = await readStatus();
    if (st) { display = { ...st, at: display ? display.at : Date.now() }; renderNow(); toast('Battery refreshed'); }
  });

  el('copyHistoryBtn').addEventListener('click', function () {
    if (!samples.length) { toast('No samples yet'); return; }
    const text = samples.map(function (s) { return new Date(s.at).toISOString() + '\t' + s.levelPct + '%\t' + (s.charging ? 'charging' : 'discharging') + (s.saver ? '\tsaver' : ''); }).join('\n');
    copyText(text, 'History copied');
  });
  el('clearHistoryBtn').addEventListener('click', async function () {
    if (!samples.length) { toast('History is already empty'); return; }
    const ok = AG && AG.ui && AG.ui.confirm
      ? await AG.ui.confirm({ title: 'Clear battery history?', message: 'All samples and sessions on this phone will be deleted.', ok: 'Clear', destructive: true })
      : confirm('Clear battery history?');
    if (!ok) return;
    samples = [];
    storage.remove('battery.samples');
    renderAll();
    toast('History cleared');
  });

  // settings
  el('setWarn').addEventListener('change', function () {
    settings.warn = el('setWarn').checked; saveSettings(); renderNow();
    el('settingsMsg').textContent = 'Settings saved.';
  });
  el('setThreshold').addEventListener('change', function () {
    settings.threshold = Number(el('setThreshold').value) || 20;
    saveSettings(); renderNow();
    el('settingsMsg').textContent = 'Settings saved.';
  });
  el('setWarn').checked = !!settings.warn;
  el('setThreshold').value = String(settings.threshold || 20);

  // live battery events while open + resume resample
  if (AG && AG.on) {
    AG.on('battery', function (raw) {
      const st = normalizeBattery(raw);
      if (!st) return;
      const at = Date.now();
      display = { ...st, at };
      const res = maybeAppend(samples, st, at, false);
      samples = res.samples;
      if (res.added) saveSamples();
      display = res.sample || display;
      renderAll();
    });
    AG.on('resume', function () { checkNow(false); });
  }

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (tab === 'now') requestAnimationFrame(drawChart);
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'now') { showTab('now'); return true; }
      return false;
    });
  }

  globalThis.__battery = {
    state: function () {
      return { samples: samples.length, last: samples.length ? samples[samples.length - 1] : null, sessions: buildSessions(samples).length, display };
    },
    checkNow: function () { return checkNow(true); },
  };

  renderAll();
  // initial live read (records a sample only if changed/new)
  checkNow(false);
  window.addEventListener('resize', drawChart);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
