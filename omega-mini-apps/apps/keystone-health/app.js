// Keystone Health — PA health plans by rating area/county + forensic claim audit intake.
// Offline v1: bundled SAMPLE plan catalog (illustrative, not live premiums) and
// on-device claim intake with heuristic flags (PA SOL, variance, NSA, 501(r),
// FDCPA vs FCEUA track). No network permission, no raw PII fields.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
  keys: function () { return Object.keys(memStore); },
};

export const AREAS = [
  { id: 1, label: 'Rating Area 1 · Northwest (Erie)', counties: ['Erie', 'Crawford', 'Mercer', 'Venango', 'Clarion', 'Forest', 'Warren', 'McKean'] },
  { id: 2, label: 'Rating Area 2 · North-Central Tier', counties: ['Elk', 'Cameron', 'Potter'] },
  { id: 3, label: 'Rating Area 3 · Northeast / Poconos', counties: ['Tioga', 'Clinton', 'Lycoming', 'Sullivan', 'Bradford', 'Susquehanna', 'Wyoming', 'Lackawanna', 'Wayne', 'Pike', 'Monroe', 'Carbon', 'Luzerne'] },
  { id: 4, label: 'Rating Area 4 · Pittsburgh / Southwest', counties: ['Lawrence', 'Beaver', 'Washington', 'Greene', 'Butler', 'Allegheny', 'Westmoreland', 'Armstrong', 'Indiana', 'Fayette'] },
  { id: 5, label: 'Rating Area 5 · Cambria / South-Central West', counties: ['Jefferson', 'Clearfield', 'Cambria', 'Somerset', 'Bedford', 'Blair', 'Huntingdon'] },
  { id: 6, label: 'Rating Area 6 · Lehigh Valley / Central', counties: ['Centre', 'Mifflin', 'Union', 'Snyder', 'Montour', 'Northumberland', 'Columbia', 'Schuylkill', 'Lehigh', 'Northampton'] },
  { id: 7, label: 'Rating Area 7 · Lancaster-York (South-Central East)', counties: ['Adams', 'York', 'Lancaster', 'Berks'] },
  { id: 8, label: 'Rating Area 8 · Southeast / Philadelphia', counties: ['Chester', 'Delaware', 'Montgomery', 'Bucks', 'Philadelphia'] },
  { id: 9, label: 'Rating Area 9 · Capital (Harrisburg)', counties: ['Fulton', 'Franklin', 'Cumberland', 'Perry', 'Juniata', 'Dauphin', 'Lebanon'] },
];

export const COUNTY_TO_AREA = {};
for (const a of AREAS) for (const c of a.counties) COUNTY_TO_AREA[c] = a.id;
export const ALL_COUNTIES = Object.keys(COUNTY_TO_AREA).sort();

export function areaForCounty(name) {
  const id = COUNTY_TO_AREA[String(name || '').trim()];
  if (!id) return null;
  return AREAS.find(function (a) { return a.id === id; }) || null;
}
export function countiesInArea(id) {
  const a = AREAS.find(function (x) { return x.id === Number(id); });
  return a ? a.counties.slice() : [];
}

// Bundled SAMPLE catalog. Tuples: id, issuer, metal, type, illustrativePremium/mo, deductible, ratingAreas.
// Premiums are placeholders to exercise filtering — NOT live quotes.
const PLAN_TUPLES = [
  ['p01', 'UPMC Health Plan', 'Silver', 'HMO', 412, 4500, [1, 4, 5]],
  ['p02', 'Highmark', 'Bronze', 'PPO', 318, 8900, [1, 2, 4, 5, 6, 7, 9]],
  ['p03', 'Ambetter', 'Gold', 'EPO', 489, 1500, [1]],
  ['p04', 'Highmark', 'Silver', 'PPO', 398, 4200, [2, 3, 5, 6]],
  ['p05', 'Geisinger Health Plan', 'Bronze', 'HMO', 305, 9200, [2, 3, 6]],
  ['p06', 'UPMC Health Plan', 'Gold', 'HMO', 512, 1200, [2, 4]],
  ['p07', 'Geisinger Health Plan', 'Silver', 'HMO', 421, 3800, [3, 6, 9]],
  ['p08', 'Independence Blue Cross', 'Bronze', 'HMO', 334, 9100, [3, 8]],
  ['p09', 'Highmark', 'Gold', 'PPO', 535, 1000, [3, 4, 5, 7]],
  ['p10', 'UPMC Health Plan', 'Silver', 'HMO', 438, 4500, [4, 5]],
  ['p11', 'Aetna', 'Bronze', 'PPO', 351, 8800, [4, 8]],
  ['p12', 'Highmark', 'Platinum', 'PPO', 642, 250, [4, 9]],
  ['p13', 'Geisinger Health Plan', 'Silver', 'HMO', 415, 4000, [5, 6, 9]],
  ['p14', 'Capital Blue Cross', 'Bronze', 'PPO', 329, 9000, [6, 7, 9]],
  ['p15', 'UPMC Health Plan', 'Catastrophic', 'HMO', 268, 9200, [6]],
  ['p16', 'Capital Blue Cross', 'Silver', 'PPO', 436, 4100, [7, 9]],
  ['p17', 'Highmark', 'Gold', 'HMO', 498, 900, [7, 8, 9]],
  ['p18', 'Geisinger Health Plan', 'Bronze', 'EPO', 312, 9100, [7]],
  ['p19', 'Independence Blue Cross', 'Silver', 'HMO', 455, 4200, [8]],
  ['p20', 'Independence Blue Cross', 'Gold', 'PPO', 521, 1100, [8]],
  ['p21', 'Aetna', 'Bronze', 'PPO', 368, 8900, [8]],
  ['p22', 'UnitedHealthcare', 'Silver', 'PPO', 447, 4300, [7, 8]],
  ['p23', 'Capital Blue Cross', 'Gold', 'PPO', 505, 950, [7, 9]],
  ['p24', 'Highmark', 'Silver', 'PPO', 429, 4400, [6, 7, 9]],
  ['p25', 'Ambetter', 'Bronze', 'EPO', 298, 9300, [1, 9]],
  ['p26', 'Aetna', 'Silver', 'PPO', 462, 3900, [8, 9]],
  ['p27', 'Geisinger Health Plan', 'Gold', 'HMO', 509, 1050, [3, 6]],
];
export const PLANS = PLAN_TUPLES.map(function (t) {
  return {
    id: t[0], issuer: t[1], metal: t[2], type: t[3],
    premium: t[4], deductible: t[5], areas: t[6].slice(),
    name: t[2] + ' ' + t[3] + ' — deductible $' + t[5].toLocaleString('en-US'),
    sample: true,
  };
});

export function filterPlans(plans, opts) {
  const o = opts || {};
  const area = o.area === '' || o.area == null ? null : Number(o.area);
  const metal = o.metal || '';
  const q = String(o.q || '').trim().toLowerCase();
  return (plans || []).filter(function (p) {
    if (area !== null && p.areas.indexOf(area) === -1) return false;
    if (metal && p.metal !== metal) return false;
    if (q && (p.issuer + ' ' + p.metal + ' ' + p.type + ' ' + p.name).toLowerCase().indexOf(q) === -1) return false;
    if (o.favOnly && !(o.favs && o.favs[p.id])) return false;
    return true;
  });
}

export function parseDateUTC(s) {
  if (!s) return null;
  const m = String(s).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}
export function isoDate(d) {
  if (!d) return null;
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
}
export function addYears(d, years) {
  return new Date(Date.UTC(d.getUTCFullYear() + years, d.getUTCMonth(), d.getUTCDate()));
}
export function formatMoney(n) {
  if (n === null || n === undefined || !isFinite(Number(n))) return '—';
  return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function auditClaim(input, today) {
  const inp = input || {};
  const num = function (v) {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : null;
  };
  const billed = num(inp.billed), allowed = num(inp.allowed),
    patient = num(inp.patientResp), inNet = num(inp.inNet);
  const flags = [];
  const add = function (level, code, label) { flags.push({ level: level, code: code, label: label }); };

  const todayD = today ? parseDateUTC(typeof today === 'string' ? today : isoDate(today)) : parseDateUTC(isoDate(new Date()));
  const svc = parseDateUTC(inp.serviceDate);
  let solDate = null, variancePct = null;
  if (svc && todayD) {
    solDate = addYears(svc, 4);
    if (todayD.getTime() > solDate.getTime()) {
      add('danger', 'SOL_PAST', 'Past PA 4-year SOL heuristic: service ' + isoDate(svc) + ' + 4 years = ' + isoDate(solDate) + '. Verify accrual/tolling before acting — not legal advice.');
    } else {
      const days = Math.round((solDate.getTime() - todayD.getTime()) / 86400000);
      if (days <= 180) add('warn', 'SOL_NEAR', 'Within ~6 months of the PA 4-year SOL heuristic date (' + isoDate(solDate) + ', in ' + days + ' days). Calendar it.');
      else add('ok', 'SOL_OK', 'Inside PA 4-year SOL heuristic window (service + 4y = ' + isoDate(solDate) + '). Accrual/tolling still fact-specific.');
    }
  }

  if (billed !== null && allowed !== null && allowed > 0) {
    variancePct = Math.round(((billed - allowed) / allowed) * 100);
    const diff = billed - allowed;
    if (diff >= 100 && variancePct >= 50) {
      add('warn', 'HIGH_VARIANCE', 'High billed-vs-allowed variance: billed ' + formatMoney(billed) + ' vs allowed ' + formatMoney(allowed) + ' (+' + variancePct + '%, ' + formatMoney(diff) + '). Review contracted rate / MPFS pricing and the EOB.');
    } else {
      add('ok', 'VARIANCE_OK', 'Billed-vs-allowed variance is modest (' + (variancePct >= 0 ? '+' : '') + variancePct + '%).');
    }
  } else if (billed !== null && billed > 0 && allowed === null) {
    add('info', 'NO_ALLOWED', 'No allowed/paid amount entered yet — variance check needs the EOB allowed amount.');
  }

  if (inp.setting === 'emergency_oon') {
    if (patient !== null && inNet !== null && patient > inNet) {
      add('danger', 'NSA_COST', 'Emergency out-of-network: patient responsibility ' + formatMoney(patient) + ' exceeds in-network estimate ' + formatMoney(inNet) + ' — No Surprises Act cost-sharing check. Ask for the NSA calculation in writing.');
    } else if (patient !== null && inNet === null) {
      add('info', 'NSA_NEEDS_EST', 'Emergency out-of-network: add an in-network cost-share estimate to test NSA cost-sharing caps.');
    } else if (patient !== null && inNet !== null) {
      add('ok', 'NSA_OK', 'Emergency OON patient responsibility is within the in-network estimate entered.');
    }
  }

  const isNonprofit = !!inp.nonprofit || inp.setting === 'nonprofit_hospital';
  if (isNonprofit && inp.eca) {
    const first = parseDateUTC(inp.firstStatement), ecaD = parseDateUTC(inp.ecaDate);
    if (first && ecaD) {
      const days = Math.round((ecaD.getTime() - first.getTime()) / 86400000);
      if (days < 0) add('warn', 'FIVE01R_ORDER', 'ECA date is before the first statement date — check the dates entered.');
      else if (days < 120) add('danger', 'FIVE01R_EARLY', 'Nonprofit hospital ECA only ' + days + ' days after first statement (<120-day 501(r) moratorium heuristic). Request FAP/billing review in writing.');
      else add('info', 'FIVE01R_TIMING', 'ECA is ' + days + ' days after first statement (at/after 120 days); financial assistance policy (FAP) obligations may still apply.');
    } else {
      add('info', 'FIVE01R_NEEDS_DATES', 'Nonprofit hospital + ECA: add first-statement and ECA dates to test the 120-day 501(r) timing heuristic.');
    }
  }

  if (inp.track === 'fdcpa') add('info', 'TRACK_A', 'Track A — FDCPA framing (third-party debt collector). Keep validation/dispute letters tied to the collector, not the hospital.');
  if (inp.track === 'fceua') add('info', 'TRACK_B', 'Track B — PA FCEUA framing (original creditor). Duties differ from FDCPA Track A; confirm classification on the facts.');

  return { flags: flags, variancePct: variancePct, solDate: solDate ? isoDate(solDate) : null, billed: billed, allowed: allowed, patientResp: patient, inNet: inNet };
}

export const SEED_CLAIMS = [
  { id: 'sample-1', sample: true, pseudonym: 'KH-SAMPLE01', county: 'Allegheny', serviceDate: '2021-02-01', firstStatement: '2021-02-15', ecaDate: '', billed: 1240, allowed: 310, patientResp: 310, inNet: null, setting: 'innetwork', track: 'fceua', nonprofit: false, eca: false, createdAt: 'sample' },
  { id: 'sample-2', sample: true, pseudonym: 'KH-SAMPLE02', county: 'Philadelphia', serviceDate: '2026-10-03', firstStatement: '2026-10-20', ecaDate: '', billed: 8900, allowed: null, patientResp: 2100, inNet: 400, setting: 'emergency_oon', track: 'none', nonprofit: false, eca: false, createdAt: 'sample' },
  { id: 'sample-3', sample: true, pseudonym: 'KH-SAMPLE03', county: 'Dauphin', serviceDate: '2026-10-20', firstStatement: '2026-11-01', ecaDate: '2026-11-20', billed: 3200, allowed: 900, patientResp: 900, inNet: null, setting: 'nonprofit_hospital', track: 'fdcpa', nonprofit: true, eca: true, createdAt: 'sample' },
];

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
async function pseudonymize(text) {
  const s = String(text || '');
  try {
    if (globalThis.crypto && crypto.subtle && crypto.subtle.digest) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
  } catch (e) { /* fall through */ }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 0x01000193) >>> 0; }
  return ('0000000' + h1.toString(16)).slice(-8) + 'fallback';
}

function init() {
  let settings = Object.assign({ homeCounty: 'Philadelphia', areaFilter: '', metalFilter: '', q: '' }, storage.get('kh.settings', {}) || {});
  let favs = storage.get('kh.favs', {}) || {};
  let claims = storage.get('kh.claims', null);
  if (claims === null) { claims = SEED_CLAIMS.slice(); storage.set('kh.claims', claims); }
  let note = storage.get('kh.note', '') || '';
  let currentTab = 'plans';

  function saveSettings() { storage.set('kh.settings', settings); }
  function saveFavs() { storage.set('kh.favs', favs); }
  function saveClaims() { storage.set('kh.claims', claims); }
  function panelMsg(id, text, ok) {
    const m = el(id);
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
  }
  function flagBadge(flag) {
    const cls = flag.level === 'danger' ? 'flag-danger' : flag.level === 'warn' ? 'flag-warn' : flag.level === 'ok' ? 'flag-ok' : 'flag-info';
    return elem('span', 'ag-badge ' + cls, flag.code);
  }
  function renderFlags(container, flags) {
    container.innerHTML = '';
    if (!flags.length) { container.appendChild(elem('p', 'ag-caption ag-muted', 'No flags — enter county, service date and amounts.')); return; }
    const wrap = elem('div', 'flag-list');
    for (const f of flags) {
      const item = elem('div', 'flag-item ' + (f.level === 'danger' ? 'flag-danger' : f.level === 'warn' ? 'flag-warn' : f.level === 'ok' ? 'flag-ok' : 'flag-info'));
      item.textContent = f.label;
      wrap.appendChild(item);
    }
    container.appendChild(wrap);
  }

  // ---- populate selects ----
  function fillCountySelect(sel, selected) {
    sel.innerHTML = '';
    for (const c of ALL_COUNTIES) {
      const o = elem('option', null, c + ' — Area ' + COUNTY_TO_AREA[c]);
      o.value = c;
      if (c === selected) o.selected = true;
      sel.appendChild(o);
    }
  }
  fillCountySelect(el('lookupCounty'), settings.homeCounty);
  fillCountySelect(el('auditCounty'), settings.homeCounty);
  const areaSel = el('areaFilter');
  areaSel.innerHTML = '';
  const allOpt = elem('option', null, 'All 9 rating areas'); allOpt.value = ''; areaSel.appendChild(allOpt);
  for (const a of AREAS) {
    const o = elem('option', null, a.label); o.value = String(a.id); areaSel.appendChild(o);
  }

  // ---- county lookup ----
  function renderLookup() {
    const county = el('lookupCounty').value;
    settings.homeCounty = county; saveSettings();
    const area = areaForCounty(county);
    const wrap = el('lookupResult');
    wrap.innerHTML = '';
    if (!area) { wrap.appendChild(elem('p', 'ag-caption', 'Pick a Pennsylvania county.')); return; }
    const head = elem('div', 'ag-row');
    head.append(elem('span', 'ag-title grow', county + ' County'), elem('span', 'ag-badge ag-badge-success', 'Rating Area ' + area.id));
    wrap.appendChild(head);
    wrap.appendChild(elem('p', 'ag-caption ag-muted', area.label + ' — ' + area.counties.length + ' counties share this area:'));
    const chips = elem('div');
    for (const c of area.counties) {
      const chip = elem('span', 'chip' + (c === county ? ' is-home' : ''), c);
      chips.appendChild(chip);
    }
    wrap.appendChild(chips);
    const n = filterPlans(PLANS, { area: String(area.id) }).length;
    wrap.appendChild(elem('p', 'ag-caption', n + ' sample plan(s) touch Area ' + area.id + ' in the bundled catalog.'));
  }
  el('lookupCounty').addEventListener('change', renderLookup);
  el('lookupPlansBtn').addEventListener('click', function () {
    const area = areaForCounty(el('lookupCounty').value);
    if (!area) return;
    settings.areaFilter = String(area.id); saveSettings();
    el('areaFilter').value = String(area.id);
    renderPlans();
    showTab('plans');
    panelMsg('planMsg', 'Showing sample plans for ' + area.label + '.', true);
  });
  el('lookupAuditBtn').addEventListener('click', function () {
    el('auditCounty').value = el('lookupCounty').value;
    renderAuditPreview();
    showTab('audit');
  });

  // ---- plans ----
  function renderPlans() {
    settings.areaFilter = el('areaFilter').value;
    settings.metalFilter = el('metalFilter').value;
    settings.q = el('issuerSearch').value;
    saveSettings();
    const visible = filterPlans(PLANS, {
      area: settings.areaFilter, metal: settings.metalFilter, q: settings.q,
      favOnly: el('favOnlyPlans').checked, favs: favs,
    });
    el('statPlans').textContent = String(PLANS.length);
    el('statFavs').textContent = String(Object.keys(favs).length);
    el('plansMeta').textContent = visible.length + ' shown of ' + PLANS.length + ' sample plans · illustrative premiums, verify live';
    const wrap = el('planList');
    wrap.innerHTML = '';
    for (const p of visible) {
      const card = elem('div', 'ag-card ag-card-outlined plan-card');
      const head = elem('div', 'plan-head');
      head.append(elem('span', 'ag-badge metal-badge metal-' + p.metal, p.metal), elem('span', 'plan-title', p.issuer + ' — ' + p.name));
      card.appendChild(head);
      const meta = elem('div', 'meta-row');
      meta.append(
        elem('span', 'ag-badge ag-badge-neutral', 'SAMPLE'),
        elem('span', 'ag-badge ag-badge-neutral', 'illustrative ' + formatMoney(p.premium) + '/mo'),
        elem('span', 'ag-badge ag-badge-neutral', 'deductible ' + formatMoney(p.deductible)),
        elem('span', 'ag-badge ag-badge-neutral', 'Areas ' + p.areas.join(', '))
      );
      card.appendChild(meta);
      const actions = elem('div', 'actions-row2');
      const fav = elem('button', 'ag-btn ag-btn-tonal icon-btn' + (favs[p.id] ? ' is-fav' : ''), favs[p.id] ? '★' : '☆');
      fav.type = 'button';
      fav.setAttribute('aria-label', (favs[p.id] ? 'Unfavorite ' : 'Favorite ') + p.issuer + ' ' + p.name);
      fav.addEventListener('click', function () {
        if (favs[p.id]) delete favs[p.id]; else favs[p.id] = true;
        saveFavs(); renderPlans();
      });
      const copy = elem('button', 'ag-btn ag-btn-tonal', 'Copy summary');
      copy.type = 'button';
      copy.addEventListener('click', function () {
        copyText(p.issuer + ' ' + p.name + ' | SAMPLE illustrative ' + formatMoney(p.premium) + '/mo, deductible ' + formatMoney(p.deductible) + ' | PA Rating Areas ' + p.areas.join(', ') + ' — verify live on Pennie/HealthCare.gov', 'Plan summary copied');
      });
      const auditBtn = elem('button', 'ag-btn ag-btn-tonal', 'Audit claim in Area ' + p.areas[0]);
      auditBtn.type = 'button';
      auditBtn.addEventListener('click', function () {
        const area = AREAS.find(function (a) { return a.id === p.areas[0]; });
        if (area && area.counties.length) { el('auditCounty').value = area.counties[0]; }
        renderAuditPreview();
        showTab('audit');
        panelMsg('claimMsg', 'County presets are in ' + (area ? area.label : 'your area') + ' — adjust to the claim county.', true);
      });
      actions.append(fav, copy, auditBtn);
      card.appendChild(actions);
      wrap.appendChild(card);
    }
    if (!visible.length) wrap.appendChild(elem('p', 'ag-caption ag-muted', 'No sample plans match — clear a filter above.'));
  }
  el('areaFilter').addEventListener('change', renderPlans);
  el('metalFilter').addEventListener('change', renderPlans);
  el('issuerSearch').addEventListener('input', renderPlans);
  el('favOnlyPlans').addEventListener('change', renderPlans);
  el('clearFiltersBtn').addEventListener('click', function () {
    el('areaFilter').value = ''; el('metalFilter').value = ''; el('issuerSearch').value = '';
    el('favOnlyPlans').checked = false;
    renderPlans();
  });

  // ---- audit form ----
  function readAuditForm() {
    return {
      county: el('auditCounty').value,
      serviceDate: el('serviceDate').value,
      firstStatement: el('firstStatement').value,
      ecaDate: el('ecaDate').value,
      setting: el('auditSetting').value,
      track: el('auditTrack').value,
      billed: el('billedAmt').value, allowed: el('allowedAmt').value,
      patientResp: el('patientAmt').value, inNet: el('inNetAmt').value,
      nonprofit: el('auditNonprofit').checked, eca: el('auditEca').checked,
    };
  }
  function renderAuditPreview() {
    const c = readAuditForm();
    const area = areaForCounty(c.county);
    el('auditAreaHint').textContent = area ? (c.county + ' County is in ' + area.label + '.') : 'Pick a PA county.';
    const res = auditClaim(c);
    renderFlags(el('auditPreview'), res.flags);
    return res;
  }
  const auditIds = ['auditCounty', 'serviceDate', 'firstStatement', 'ecaDate', 'auditSetting', 'auditTrack', 'billedAmt', 'allowedAmt', 'patientAmt', 'inNetAmt', 'auditNonprofit', 'auditEca'];
  for (const id of auditIds) {
    el(id).addEventListener('change', renderAuditPreview);
    el(id).addEventListener('input', renderAuditPreview);
  }

  el('pseudoBtn').addEventListener('click', async function () {
    const ref = el('privateRef').value.trim();
    if (!ref) { panelMsg('claimMsg', 'Type a private reference first. It is hashed on-device and never saved.', false); return; }
    const hex = await pseudonymize(ref);
    el('pseudoInput').value = 'KH-' + hex.slice(0, 10).toUpperCase();
    el('privateRef').value = '';
    panelMsg('claimMsg', 'Pseudonym ready (hash only). Private reference cleared — never stored.', true);
    toast('Pseudonymized locally');
  });

  el('saveClaimBtn').addEventListener('click', function () {
    const c = readAuditForm();
    if (!c.county) { panelMsg('claimMsg', 'Pick a county.', false); return; }
    if (!c.serviceDate) { panelMsg('claimMsg', 'Enter the date of service (SOL is measured from it).', false); return; }
    if (c.billed === '' || Number(c.billed) < 0) { panelMsg('claimMsg', 'Enter billed amount (0 or more).', false); return; }
    const pseudo = el('pseudoInput').value.trim() || ('KH-' + Date.now().toString(36).toUpperCase());
    const claim = {
      id: 'c-' + Date.now().toString(36),
      sample: false,
      pseudonym: pseudo,
      county: c.county, serviceDate: c.serviceDate,
      firstStatement: c.firstStatement, ecaDate: c.ecaDate,
      billed: Number(c.billed),
      allowed: c.allowed === '' ? null : Number(c.allowed),
      patientResp: c.patientResp === '' ? null : Number(c.patientResp),
      inNet: c.inNet === '' ? null : Number(c.inNet),
      setting: c.setting, track: c.track, nonprofit: c.nonprofit, eca: c.eca,
      createdAt: isoDate(new Date()),
    };
    claims.unshift(claim);
    saveClaims();
    renderClaims();
    panelMsg('claimMsg', 'Claim ' + pseudo + ' saved on-device (' + claim.county + ' County, Area ' + (areaForCounty(claim.county) || {}).id + ').', true);
    toast('Claim saved');
    if (AG && AG.device && AG.device.haptic) AG.device.haptic('success');
  });

  // ---- saved claims ----
  function renderClaims() {
    const wrap = el('claimsList');
    wrap.innerHTML = '';
    const dangerCount = claims.filter(function (cl) { return auditClaim(cl).flags.some(function (f) { return f.level === 'danger'; }); }).length;
    el('claimsMeta').textContent = claims.length + ' claim(s) on-device · ' + dangerCount + ' with a danger-level flag · samples are seeded examples';
    for (const cl of claims) {
      const area = areaForCounty(cl.county);
      const res = auditClaim(cl);
      const card = elem('div', 'ag-card ag-card-outlined claim-card');
      const head = elem('div', 'claim-head');
      head.append(
        elem('span', 'ag-badge ag-badge-neutral', cl.sample ? 'SAMPLE' : 'SAVED'),
        elem('span', 'claim-title', cl.pseudonym + ' — ' + cl.county + ' Co. (Area ' + (area ? area.id : '?') + ')')
      );
      card.appendChild(head);
      const meta = elem('div', 'meta-row');
      meta.append(
        elem('span', 'ag-badge ag-badge-neutral', 'service ' + cl.serviceDate),
        elem('span', 'ag-badge ag-badge-neutral', 'billed ' + formatMoney(cl.billed)),
        elem('span', 'ag-badge ag-badge-neutral', 'allowed ' + formatMoney(cl.allowed)),
        elem('span', 'ag-badge ag-badge-neutral', 'patient ' + formatMoney(cl.patientResp))
      );
      if (res.variancePct !== null) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', 'variance ' + res.variancePct + '%'));
      if (res.solDate) meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', 'SOL≈' + res.solDate));
      card.appendChild(meta);
      const flagsWrap = elem('div');
      renderFlags(flagsWrap, res.flags);
      card.appendChild(flagsWrap);
      const actions = elem('div', 'actions-row2');
      const copy = elem('button', 'ag-btn ag-btn-tonal', 'Copy summary');
      copy.type = 'button';
      copy.addEventListener('click', function () {
        const flagText = res.flags.map(function (f) { return f.code; }).join(', ') || 'no flags';
        copyText(cl.pseudonym + ' | ' + cl.county + ' Co. Area ' + (area ? area.id : '?') + ' | service ' + cl.serviceDate + ' | billed ' + formatMoney(cl.billed) + ' allowed ' + formatMoney(cl.allowed) + ' patient ' + formatMoney(cl.patientResp) + ' | flags: ' + flagText, 'Claim summary copied');
      });
      const del = elem('button', 'ag-btn ag-btn-tonal', 'Delete');
      del.type = 'button';
      del.addEventListener('click', async function () {
        let ok = true;
        if (AG && AG.ui && AG.ui.confirm) {
          try { ok = await AG.ui.confirm({ title: 'Delete this claim?', message: cl.pseudonym + ' will be removed from this device.', ok: 'Delete', destructive: true }); } catch (e) { ok = true; }
        }
        if (!ok) return;
        claims = claims.filter(function (x) { return x.id !== cl.id; });
        saveClaims(); renderClaims();
        panelMsg('claimsMsg', 'Deleted ' + cl.pseudonym + '.', true);
      });
      actions.append(copy, del);
      card.appendChild(actions);
      wrap.appendChild(card);
    }
    if (!claims.length) wrap.appendChild(elem('p', 'ag-caption ag-muted', 'No claims yet — add one above (samples can be removed with the button).'));
  }
  el('clearSeedBtn').addEventListener('click', function () {
    const before = claims.length;
    claims = claims.filter(function (c) { return !c.sample; });
    saveClaims(); renderClaims();
    panelMsg('claimsMsg', 'Removed ' + (before - claims.length) + ' sample claim(s). Your saved claims remain.', true);
  });

  // ---- areas tab ----
  function renderAreas() {
    const wrap = el('areasList');
    wrap.innerHTML = '';
    for (const a of AREAS) {
      const card = elem('div', 'ag-card ag-card-outlined area-card');
      const head = elem('div', 'plan-head');
      head.append(elem('span', 'ag-badge ag-badge-success', 'Area ' + a.id), elem('span', 'plan-title', a.label));
      card.appendChild(head);
      const chips = elem('div', 'meta-row');
      for (const c of a.counties) chips.appendChild(elem('span', 'chip', c));
      card.appendChild(chips);
      const n = filterPlans(PLANS, { area: String(a.id) }).length;
      card.appendChild(elem('p', 'ag-caption ag-muted', n + ' sample plan(s) touch this area.'));
      const actions = elem('div', 'actions-row2');
      const view = elem('button', 'ag-btn ag-btn-tonal', 'View plans');
      view.type = 'button';
      view.addEventListener('click', function () {
        settings.areaFilter = String(a.id); saveSettings();
        el('areaFilter').value = String(a.id);
        renderPlans(); showTab('plans');
      });
      const audit = elem('button', 'ag-btn ag-btn-tonal', 'Audit claim here');
      audit.type = 'button';
      audit.addEventListener('click', function () {
        el('auditCounty').value = a.counties[0];
        renderAuditPreview(); showTab('audit');
      });
      actions.append(view, audit);
      card.appendChild(actions);
      wrap.appendChild(card);
    }
  }

  // ---- note ----
  el('saveNoteBtn').addEventListener('click', function () {
    note = el('guideNote').value;
    storage.set('kh.note', note);
    const m = el('noteMsg');
    m.textContent = 'Note saved on-device.';
    m.classList.add('ok');
    toast('Note saved');
  });

  // ---- tabs ----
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
      if (currentTab !== 'plans') { showTab('plans'); return true; }
      return false;
    });
  }

  globalThis.__keystone = {
    state: function () {
      return {
        plans: PLANS.length, claims: claims.length,
        favorites: Object.keys(favs),
        homeCounty: settings.homeCounty,
        homeArea: (areaForCounty(settings.homeCounty) || {}).id || null,
        currentTab: currentTab,
        counties: ALL_COUNTIES.length, areas: AREAS.length,
      };
    },
    areaForCounty: areaForCounty,
    auditClaim: auditClaim,
    filterPlans: filterPlans,
    showTab: showTab,
  };

  // init values
  el('areaFilter').value = String(settings.areaFilter || '');
  el('metalFilter').value = String(settings.metalFilter || '');
  el('issuerSearch').value = String(settings.q || '');
  el('guideNote').value = note || '';
  renderLookup();
  renderPlans();
  renderAuditPreview();
  renderClaims();
  renderAreas();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
