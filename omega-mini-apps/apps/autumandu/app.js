// AutuMandu — vehicle fuel log (mini-app edition).
// Cars, refuelings (full-tank consumption per fuel category, partial-fill
// handling), recurring other costs, time/distance reminders, reports with
// the missing-fill balancing heuristic, and CSV export. All local.

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG && AG.storage ? AG.storage : {
  get: function (k, fb) { return k in memStore ? memStore[k] : fb; },
  set: function (k, v) { memStore[k] = v; },
  remove: function (k) { delete memStore[k]; },
};

export const CATEGORIES = ['Petrol', 'Diesel', 'Gas / LPG', 'Electric', 'Other'];
export const INTERVALS = ['once', 'daily', 'monthly', 'quarterly', 'yearly'];
const INTERVAL_CODE = { once: 0, daily: 1, monthly: 2, quarterly: 3, yearly: 4 };

export function parseDecimal(v) {
  if (v === null || v === undefined) return null;
  let s = String(v).trim().replace(/\s+/g, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export function validDateStr(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const p = s.split('-').map(Number);
  if (p[1] < 1 || p[1] > 12 || p[2] < 1 || p[2] > 31) return false;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}
export function addMonths(dateStr, months) {
  const p = dateStr.split('-').map(Number);
  const total = (p[0] * 12 + (p[1] - 1)) + months;
  const y = Math.floor(total / 12), m = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d = Math.min(p[2], lastDay);
  const pad = function (n) { return String(n).padStart(2, '0'); };
  return y + '-' + pad(m) + '-' + pad(d);
}
export function addDays(dateStr, days) {
  const p = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]) + days * 86400000);
  const pad = function (n) { return String(n).padStart(2, '0'); };
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}
export function occurrenceDates(cost, untilStr) {
  if (!cost || !validDateStr(cost.date) || !validDateStr(untilStr)) return [];
  const mult = Math.max(1, Math.floor(Number(cost.multiplier) || 1));
  const end = cost.endDate && validDateStr(cost.endDate) ? cost.endDate : null;
  const out = [];
  let cur = cost.date;
  const stepMonths = { monthly: mult, quarterly: 3 * mult, yearly: 12 * mult }[cost.interval] || 0;
  for (let i = 0; i < 1000; i++) {
    if (cur > untilStr) break;
    if (end && cur > end) break;
    out.push(cur);
    if (cost.interval === 'once') break;
    cur = cost.interval === 'daily' ? addDays(cur, mult) : addMonths(cur, stepMonths);
  }
  return out;
}
export function buildSegments(refuelingsIn) {
  const list = (refuelingsIn || []).slice().sort(function (a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : a.mileage - b.mileage;
  });
  const byCat = new Map();
  for (const r of list) {
    const cat = r.fuelCategory || 'Petrol';
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push(r);
  }
  const segments = [];
  for (const [cat, arr] of byCat) {
    let prevFull = null, pendingVol = 0, pendingPrice = 0;
    for (const r of arr) {
      if (!prevFull) {
        if (!r.partial) { prevFull = r; pendingVol = 0; pendingPrice = 0; }
        continue;
      }
      pendingVol += Number(r.volume) || 0;
      pendingPrice += Number(r.priceTotal) || 0;
      if (!r.partial) {
        const distance = r.mileage - prevFull.mileage;
        if (distance > 0 && pendingVol > 0) {
          segments.push({
            category: cat,
            fromDate: prevFull.date, toDate: r.date,
            fromMileage: prevFull.mileage, toMileage: r.mileage,
            distance, volume: Math.round(pendingVol * 1000) / 1000,
            priceTotal: Math.round(pendingPrice * 100) / 100,
            consumption: Math.round((pendingVol / distance) * 100 * 100) / 100,
            pricePerUnit: pendingVol > 0 ? Math.round((pendingPrice / pendingVol) * 1000) / 1000 : null,
          });
        }
        prevFull = r; pendingVol = 0; pendingPrice = 0;
      }
    }
  }
  segments.sort(function (a, b) { return a.toDate < b.toDate ? -1 : a.toDate > b.toDate ? 1 : a.toMileage - b.toMileage; });
  return segments;
}
export function analyzeBalancing(segmentsIn) {
  const segments = segmentsIn || [];
  if (segments.length < 2) return { avg: null, hints: [] };
  const avg = segments.reduce(function (a, s) { return a + s.consumption; }, 0) / segments.length;
  const hints = [];
  for (const s of segments) {
    if (avg > 0 && s.consumption < 0.8 * avg) {
      hints.push({
        segment: s,
        ratioPct: Math.round((s.consumption / avg) * 100),
        estimatedMissingVolume: Math.round(((avg - s.consumption) / 100) * s.distance * 1000) / 1000,
        balancedConsumption: Math.round(avg * 100) / 100,
      });
    }
  }
  return { avg: Math.round(avg * 100) / 100, hints };
}
export function currentOdometer(car, refuelings) {
  let cur = Number(car && car.initialMileage) || 0;
  for (const r of refuelings || []) if (r.carId === car.id) cur = Math.max(cur, Number(r.mileage) || 0);
  return cur;
}
export function carTotals(car, refuelings, costs, todayStr) {
  const fills = (refuelings || []).filter(function (r) { return r.carId === car.id; });
  const fuelSpend = fills.reduce(function (a, r) { return a + (Number(r.priceTotal) || 0); }, 0);
  const totalVol = fills.reduce(function (a, r) { return a + (Number(r.volume) || 0); }, 0);
  let otherSpend = 0;
  for (const c of costs || []) {
    if (c.carId !== car.id) continue;
    otherSpend += occurrenceDates(c, todayStr).length * (Number(c.amount) || 0);
  }
  const odo = currentOdometer(car, refuelings);
  const distance = Math.max(0, odo - (Number(car.initialMileage) || 0));
  const total = fuelSpend + otherSpend;
  return {
    fuelSpend: Math.round(fuelSpend * 100) / 100,
    otherSpend: Math.round(otherSpend * 100) / 100,
    totalSpend: Math.round(total * 100) / 100,
    totalVolume: Math.round(totalVol * 1000) / 1000,
    avgPricePerUnit: totalVol > 0 ? Math.round((fuelSpend / totalVol) * 1000) / 1000 : null,
    odometer: odo, distance,
    costPer100: distance > 0 ? Math.round((total / distance) * 100 * 100) / 100 : null,
  };
}
export function remindersDue(reminders, cars, refuelings, todayStr) {
  const carById = new Map((cars || []).map(function (c) { return [c.id, c]; }));
  const due = [];
  for (const rem of reminders || []) {
    if (rem.dismissed) continue;
    if (rem.snoozedUntil && rem.snoozedUntil > todayStr) continue;
    const car = carById.get(rem.carId);
    if (!car) continue;
    if (rem.unit === 'distance') {
      const target = (Number(rem.startMileage) || 0) + (Number(rem.count) || 0);
      const nowOdo = currentOdometer(car, refuelings);
      if (nowOdo >= target) due.push({ ...rem, reason: 'reached ' + target + ' (now ' + nowOdo + ')', dueLabel: target + ' odometer' });
    } else {
      let dueDate = null;
      if (rem.unit === 'days') dueDate = addDays(rem.startDate, Number(rem.count) || 0);
      else if (rem.unit === 'months') dueDate = addMonths(rem.startDate, Number(rem.count) || 0);
      else if (rem.unit === 'years') dueDate = addMonths(rem.startDate, (Number(rem.count) || 0) * 12);
      if (dueDate && todayStr >= dueDate) due.push({ ...rem, reason: 'due since ' + dueDate, dueLabel: dueDate });
    }
  }
  return due;
}
function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function exportCsv(db) {
  const cars = db.cars || [], fills = db.refuelings || [], costs = db.costs || [], rems = db.reminders || [];
  const typeIds = new Map();
  const fuelTypes = [];
  for (const r of fills) {
    const key = (r.fuelType || '') + '|' + (r.fuelCategory || '');
    if (!typeIds.has(key)) { typeIds.set(key, fuelTypes.length + 1); fuelTypes.push({ id: typeIds.get(key), name: r.fuelType || '', category: r.fuelCategory || '' }); }
  }
  const rows = [];
  const section = function (title, header, body) { rows.push('# ' + title, header, ...body, ''); };
  section('cars', 'id,name,color,initial_mileage,buying_price,num_tires',
    cars.map(function (c) { return [c.id, c.name, c.color, c.initialMileage || 0, c.buyingPrice || '', c.tires || ''].map(csvCell).join(','); }));
  section('fuel_types', 'id,name,category',
    fuelTypes.map(function (t) { return [t.id, t.name, t.category].map(csvCell).join(','); }));
  section('refuelings', 'id,car_id,date,volume,fuel_type_id,station,price,mileage,partial,note',
    fills.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (r) {
      return [r.id, r.carId, r.date, r.volume, typeIds.get((r.fuelType || '') + '|' + (r.fuelCategory || '')) || '', r.station || '', r.priceTotal, r.mileage, r.partial ? 1 : 0, r.note || ''].map(csvCell).join(',');
    }));
  section('other_costs', 'id,car_id,title,date,amount,recurrence_interval,recurrence_multiplier,end_date,note',
    costs.map(function (c) { return [c.id, c.carId, c.title, c.date, c.amount, INTERVAL_CODE[c.interval] ?? 0, c.multiplier || 1, c.endDate || '', c.note || ''].map(csvCell).join(','); }));
  section('reminders', 'id,car_id,title,after_time_span_unit,after_time_span_count,after_distance,start_date,start_mileage,notification_dismissed,snoozed_until',
    rems.map(function (r) {
      const unitCode = { days: 0, months: 1, years: 2, distance: 3 }[r.unit] ?? 0;
      return [r.id, r.carId, r.title, unitCode, r.unit === 'distance' ? '' : (r.count || ''), r.unit === 'distance' ? (r.count || '') : '', r.startDate || '', r.startMileage || '', r.dismissed ? 1 : 0, r.snoozedUntil || ''].map(csvCell).join(',');
    }));
  return rows.join('\n');
}
export function exampleData(now) {
  const t = now || Date.now();
  const car = { id: 'car-example', name: 'Example Golf', color: '#1565C0', initialMileage: 45000, buyingPrice: 8500, tires: 4, createdAt: t };
  const fill = function (id, date, mileage, volume, price, partial) {
    return { id, carId: car.id, date, mileage, volume, priceTotal: price, fuelCategory: 'Petrol', fuelType: 'Petrol 95', partial: !!partial, station: 'Example Fuels', note: '' };
  };
  const refuelings = [
    fill('fill-1', '2026-10-01', 45200, 40, 64.00, false),
    fill('fill-2', '2026-10-20', 45600, 15, 24.00, true),
    fill('fill-3', '2026-11-02', 45900, 42, 67.20, false),
    fill('fill-4', '2026-11-24', 46500, 30, 48.00, false),
    fill('fill-5', '2026-12-10', 47100, 44, 70.40, false),
  ];
  const costs = [{ id: 'cost-1', carId: car.id, title: 'Vehicle tax', date: '2026-01-15', amount: 320, interval: 'yearly', multiplier: 1, endDate: null, note: 'Example recurring cost' }];
  const reminders = [
    { id: 'rem-1', carId: car.id, title: 'Oil change', unit: 'distance', count: 10000, startDate: '2026-10-01', startMileage: 45200, dismissed: false, snoozedUntil: null },
    { id: 'rem-2', carId: car.id, title: 'Winter tires', unit: 'months', count: 11, startDate: '2025-12-01', startMileage: 45000, dismissed: false, snoozedUntil: null },
  ];
  return { cars: [car], refuelings, costs, reminders };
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
function todayStrLocal() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function fmtDate(s) { return s ? new Date(s + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '—'; }
function money(v) { return (Math.round((Number(v) || 0) * 100) / 100).toFixed(2); }

function init() {
  let db = storage.get('autumandu.db', null) || { cars: [], refuelings: [], costs: [], reminders: [] };
  let settings = Object.assign({ unit: 'km', activeCarId: null }, storage.get('autumandu.settings', {}) || {});
  let editingCarId = null, editingFillId = null;
  let currentTab = 'garage';

  function saveDb() { storage.set('autumandu.db', db); }
  function saveSettings() { storage.set('autumandu.settings', settings); }
  function unitWord() { return settings.unit === 'mi' ? 'mi' : 'km'; }
  function msg(id, text, isErr) {
    const m = el(id);
    m.textContent = text;
    m.classList.toggle('ok', !isErr);
    m.classList.toggle('err', !!isErr);
  }
  function carById(id) { return db.cars.find(function (c) { return c.id === id; }); }
  function activeCar() {
    return carById(settings.activeCarId) || db.cars[0] || null;
  }
  function fillCarsSelect(sel, includeNone) {
    const cur = sel.value;
    sel.innerHTML = '';
    if (includeNone) {
      const o = elem('option', null, '— Not linked —');
      o.value = '';
      sel.appendChild(o);
    }
    for (const c of db.cars) {
      const o = elem('option', null, c.name);
      o.value = c.id;
      sel.appendChild(o);
    }
    if (cur && [...sel.options].some(function (o) { return o.value === cur; })) sel.value = cur;
    else if (activeCar()) sel.value = activeCar().id;
  }
  function refreshSelects() {
    fillCarsSelect(el('fCar'), false);
    fillCarsSelect(el('ocCar'), false);
    fillCarsSelect(el('remCar'), false);
    fillCarsSelect(el('repCar'), false);
  }

  // ---- garage ----
  function renderGarage() {
    const wrap = el('carList');
    wrap.innerHTML = '';
    el('carEmpty').hidden = db.cars.length > 0;
    for (const c of db.cars) {
      const totals = carTotals(c, db.refuelings, db.costs, todayStrLocal());
      const card = elem('div', 'ag-card ag-card-outlined car-card');
      const head = elem('div', 'car-head');
      const dot = elem('span', 'car-dot');
      dot.style.background = c.color || '#888';
      const title = elem('span', 'car-title', c.name + (activeCar() && activeCar().id === c.id ? ' · active' : ''));
      head.append(dot, title);
      const meta = elem('div', 'car-meta');
      for (const t of [totals.odometer + ' ' + unitWord() + ' odometer', totals.distance + ' ' + unitWord() + ' tracked', db.refuelings.filter(function (r) { return r.carId === c.id; }).length + ' fill-ups', 'spent ' + money(totals.totalSpend)]) {
        meta.appendChild(elem('span', 'ag-badge ag-badge-neutral', t));
      }
      const actions = elem('div', 'car-actions');
      const setActive = elem('button', 'ag-btn ag-btn-tonal', activeCar() && activeCar().id === c.id ? 'Active ✓' : 'Set active');
      setActive.type = 'button';
      setActive.addEventListener('click', function () { settings.activeCarId = c.id; saveSettings(); renderAll(); });
      const edit = elem('button', 'ag-btn ag-btn-tonal', 'Edit');
      edit.type = 'button';
      edit.addEventListener('click', function () { startEditCar(c.id); });
      const del = elem('button', 'ag-btn ag-btn-danger icon-btn', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete ' + c.name);
      del.addEventListener('click', async function () {
        const ok = AG && AG.ui && AG.ui.confirm
          ? await AG.ui.confirm({ title: 'Delete this car?', message: c.name + ' — its fill-ups, costs and reminders go too.', ok: 'Delete', destructive: true })
          : confirm('Delete this car?');
        if (!ok) return;
        db.cars = db.cars.filter(function (x) { return x.id !== c.id; });
        db.refuelings = db.refuelings.filter(function (x) { return x.carId !== c.id; });
        db.costs = db.costs.filter(function (x) { return x.carId !== c.id; });
        db.reminders = db.reminders.filter(function (x) { return x.carId !== c.id; });
        if (settings.activeCarId === c.id) settings.activeCarId = db.cars[0] ? db.cars[0].id : null;
        saveDb(); saveSettings();
        if (editingCarId === c.id) clearCarForm();
        renderAll(); toast('Car deleted');
      });
      actions.append(setActive, edit, del);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
  }
  function clearCarForm() {
    editingCarId = null;
    el('cName').value = ''; el('cColor').value = '#558B2F'; el('cInitial').value = ''; el('cPrice').value = ''; el('cTires').value = '4';
    el('carFormTitle').textContent = 'Add a car';
    el('saveCarBtn').textContent = 'Save car';
    el('cancelCarBtn').hidden = true;
    msg('carMsg', '', false);
  }
  function startEditCar(id) {
    const c = carById(id);
    if (!c) return;
    editingCarId = id;
    el('cName').value = c.name; el('cColor').value = c.color || '#558B2F';
    el('cInitial').value = c.initialMileage ?? ''; el('cPrice').value = c.buyingPrice ?? ''; el('cTires').value = c.tires ?? 4;
    el('carFormTitle').textContent = 'Edit “' + c.name + '”';
    el('saveCarBtn').textContent = 'Save changes';
    el('cancelCarBtn').hidden = false;
  }
  el('saveCarBtn').addEventListener('click', function () {
    const name = el('cName').value.trim();
    const initial = parseDecimal(el('cInitial').value);
    const price = el('cPrice').value.trim() === '' ? null : parseDecimal(el('cPrice').value);
    const tires = parseDecimal(el('cTires').value);
    if (!name) { msg('carMsg', 'Car name is required.', true); return; }
    if (initial === null || initial < 0) { msg('carMsg', 'Initial odometer must be a number ≥ 0.', true); return; }
    if (price !== null && price < 0) { msg('carMsg', 'Buying price cannot be negative.', true); return; }
    const now = Date.now();
    if (editingCarId) {
      const c = carById(editingCarId);
      if (c) { c.name = name; c.color = el('cColor').value; c.initialMileage = initial; c.buyingPrice = price; c.tires = tires === null ? 4 : Math.round(tires); }
      msg('carMsg', 'Saved changes to “' + name + '”.', false);
    } else {
      const c = { id: 'car-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 6), name, color: el('cColor').value, initialMileage: initial, buyingPrice: price, tires: tires === null ? 4 : Math.round(tires), createdAt: now };
      db.cars.unshift(c);
      settings.activeCarId = c.id;
      msg('carMsg', 'Added “' + name + '”.', false);
    }
    saveDb(); saveSettings();
    clearCarForm();
    renderAll();
    toast('Car saved');
  });
  el('cancelCarBtn').addEventListener('click', clearCarForm);
  el('loadExampleBtn').addEventListener('click', function () {
    const ex = exampleData();
    db.cars = ex.cars.concat(db.cars);
    db.refuelings = ex.refuelings.concat(db.refuelings);
    db.costs = ex.costs.concat(db.costs);
    db.reminders = ex.reminders.concat(db.reminders);
    settings.activeCarId = ex.cars[0].id;
    saveDb(); saveSettings(); renderAll();
    toast('Example data loaded');
    msg('carMsg', 'Example car loaded — delete it from its card when done exploring.', false);
  });
  el('unitSwitch').addEventListener('change', function () {
    settings.unit = el('unitSwitch').checked ? 'mi' : 'km';
    saveSettings(); renderAll();
    toast('Units: ' + unitWord());
  });

  // ---- fill-ups ----
  function renderFillups() {
    fillCarsSelect(el('fCar'), false);
    const carId = el('fCar').value;
    const list = db.refuelings.filter(function (r) { return !carId || r.carId === carId; })
      .slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : b.mileage - a.mileage; });
    const wrap = el('fillList');
    wrap.innerHTML = '';
    el('fillEmpty').hidden = list.length > 0;
    for (const r of list) {
      const card = elem('div', 'ag-card ag-card-outlined fill-card');
      const head = elem('div', 'fill-head');
      const title = elem('span', 'fill-title', r.volume + ' L · ' + money(r.priceTotal));
      head.append(title, elem('span', 'ag-badge ' + (r.partial ? 'ag-badge-warning' : 'ag-badge-success'), r.partial ? 'partial' : 'full'));
      const meta = elem('p', 'ag-caption ag-muted fill-meta',
        fmtDate(r.date) + ' · ' + r.mileage + ' ' + unitWord() + ' · ' + (r.fuelType || r.fuelCategory) + (r.station ? ' · ' + r.station : ''));
      const actions = elem('div', 'card-actions');
      const edit = elem('button', 'ag-btn ag-btn-tonal', 'Edit');
      edit.type = 'button';
      edit.addEventListener('click', function () { startEditFill(r.id); });
      const del = elem('button', 'ag-btn ag-btn-danger icon-btn', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'Delete fill-up');
      del.addEventListener('click', async function () {
        const ok = AG && AG.ui && AG.ui.confirm
          ? await AG.ui.confirm({ title: 'Delete this fill-up?', message: r.date + ' · ' + r.volume + ' L', ok: 'Delete', destructive: true })
          : confirm('Delete this fill-up?');
        if (!ok) return;
        db.refuelings = db.refuelings.filter(function (x) { return x.id !== r.id; });
        if (editingFillId === r.id) clearFillForm();
        saveDb(); renderAll(); toast('Fill-up deleted');
      });
      actions.append(edit, del);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
    renderSegments(carId);
  }
  function renderSegments(carId) {
    const wrap = el('segmentList');
    wrap.innerHTML = '';
    const car = carById(carId);
    if (!car) { el('segmentEmpty').hidden = false; return; }
    const segs = buildSegments(db.refuelings.filter(function (r) { return r.carId === car.id; }));
    el('segmentEmpty').hidden = segs.length > 0;
    const byCat = {};
    for (const s of segs) { (byCat[s.category] = byCat[s.category] || []).push(s); }
    const hintKeys = new Set();
    for (const cat of Object.keys(byCat)) {
      for (const h of analyzeBalancing(byCat[cat]).hints) hintKeys.add(h.segment.toDate + '|' + h.segment.toMileage);
    }
    for (const s of segs.slice().reverse()) {
      const card = elem('div', 'ag-card ag-card-outlined fill-card');
      const head = elem('div', 'fill-head');
      const title = elem('span', 'fill-title', s.consumption + ' L/100' + unitWord() + ' · ' + s.category);
      head.append(title, elem('span', 'ag-badge ag-badge-neutral', s.distance + ' ' + unitWord()));
      const meta = elem('p', 'ag-caption ag-muted fill-meta',
        fmtDate(s.fromDate) + ' → ' + fmtDate(s.toDate) + ' · ' + s.volume + ' L used · ' + (s.pricePerUnit !== null ? s.pricePerUnit + '/L' : ''));
      card.append(head, meta);
      if (hintKeys.has(s.toDate + '|' + s.toMileage)) {
        card.appendChild(elem('p', 'ag-caption overdue', '⚠ Possibly a missing fill-up in this segment (see Reports balancing).'));
      }
      wrap.appendChild(card);
    }
  }
  function clearFillForm() {
    editingFillId = null;
    el('fVolume').value = ''; el('fPrice').value = ''; el('fMileage').value = '';
    el('fStation').value = ''; el('fNote').value = ''; el('fPartial').checked = false;
    el('fDate').value = todayStrLocal();
    el('fillFormTitle').textContent = 'Log a refueling';
    el('saveFillBtn').textContent = 'Save fill-up';
    el('cancelFillBtn').hidden = true;
    msg('fillMsg', '', false);
  }
  function startEditFill(id) {
    const r = db.refuelings.find(function (x) { return x.id === id; });
    if (!r) return;
    editingFillId = id;
    el('fCar').value = r.carId;
    el('fDate').value = r.date;
    el('fMileage').value = r.mileage;
    el('fVolume').value = r.volume;
    el('fPrice').value = r.priceTotal;
    el('fCategory').value = r.fuelCategory || 'Petrol';
    el('fType').value = r.fuelType || '';
    el('fStation').value = r.station || '';
    el('fPartial').checked = !!r.partial;
    el('fNote').value = r.note || '';
    el('fillFormTitle').textContent = 'Edit fill-up · ' + r.date;
    el('saveFillBtn').textContent = 'Save changes';
    el('cancelFillBtn').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  el('saveFillBtn').addEventListener('click', function () {
    const carId = el('fCar').value;
    if (!carId) { msg('fillMsg', 'Add a car first (Garage tab).', true); return; }
    const date = el('fDate').value;
    const mileage = parseDecimal(el('fMileage').value);
    const volume = parseDecimal(el('fVolume').value);
    const price = parseDecimal(el('fPrice').value);
    if (!validDateStr(date)) { msg('fillMsg', 'Pick a valid date.', true); return; }
    if (mileage === null || mileage < 0) { msg('fillMsg', 'Odometer must be a number ≥ 0.', true); return; }
    if (volume === null || volume <= 0) { msg('fillMsg', 'Volume must be greater than 0.', true); return; }
    if (price === null || price < 0) { msg('fillMsg', 'Total price must be ≥ 0.', true); return; }
    const fields = {
      carId, date, mileage: Math.round(mileage), volume, priceTotal: price,
      fuelCategory: el('fCategory').value, fuelType: el('fType').value.trim() || el('fCategory').value,
      partial: el('fPartial').checked, station: el('fStation').value.trim(), note: el('fNote').value.trim(),
    };
    if (editingFillId) {
      const r = db.refuelings.find(function (x) { return x.id === editingFillId; });
      if (r) Object.assign(r, fields);
      msg('fillMsg', 'Fill-up updated.', false);
    } else {
      db.refuelings.unshift({ id: 'fill-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6), ...fields });
      msg('fillMsg', 'Fill-up logged.', false);
    }
    settings.activeCarId = carId;
    saveDb(); saveSettings();
    clearFillForm();
    el('fCar').value = carId;
    renderAll();
    toast('Fill-up saved');
  });
  el('cancelFillBtn').addEventListener('click', clearFillForm);
  el('fCar').addEventListener('change', renderFillups);

  // ---- costs & reminders ----
  function nextOccurrence(cost, today) {
    const dates = occurrenceDates(cost, today);
    return dates.length ? dates[dates.length - 1] : null;
  }
  function renderCosts() {
    fillCarsSelect(el('ocCar'), false);
    const wrap = el('costList');
    wrap.innerHTML = '';
    for (const c of db.costs.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })) {
      const car = carById(c.carId);
      const card = elem('div', 'ag-card ag-card-outlined cost-card');
      const head = elem('div', 'cost-head');
      const title = elem('span', 'cost-title', c.title);
      head.append(title, elem('span', 'ag-badge ag-badge-neutral', money(c.amount)));
      const occ = occurrenceDates(c, todayStrLocal()).length;
      const meta = elem('p', 'ag-caption ag-muted cost-meta',
        (car ? car.name + ' · ' : '') + 'from ' + fmtDate(c.date) + ' · ' + c.interval + (c.interval === 'once' ? '' : ' ×' + (c.multiplier || 1)) + (c.endDate ? ' · until ' + fmtDate(c.endDate) : '') + ' · ' + occ + ' occurrence(s) so far' + (c.note ? ' · ' + c.note : ''));
      const actions = elem('div', 'card-actions');
      const del = elem('button', 'ag-btn ag-btn-danger', 'Delete');
      del.type = 'button';
      del.addEventListener('click', async function () {
        const ok = AG && AG.ui && AG.ui.confirm
          ? await AG.ui.confirm({ title: 'Delete this cost?', message: c.title, ok: 'Delete', destructive: true })
          : confirm('Delete this cost?');
        if (!ok) return;
        db.costs = db.costs.filter(function (x) { return x.id !== c.id; });
        saveDb(); renderAll(); toast('Cost deleted');
      });
      actions.appendChild(del);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
  }
  el('addCostBtn').addEventListener('click', function () {
    const title = el('ocTitle').value.trim();
    const amount = parseDecimal(el('ocAmount').value);
    const date = el('ocDate').value;
    const mult = parseDecimal(el('ocMultiplier').value);
    if (!title) { msg('costMsg', 'Title is required.', true); return; }
    if (amount === null || amount < 0) { msg('costMsg', 'Amount must be ≥ 0.', true); return; }
    if (!validDateStr(date)) { msg('costMsg', 'Pick a valid first date.', true); return; }
    if (mult === null || mult < 1) { msg('costMsg', 'Multiplier must be at least 1.', true); return; }
    db.costs.unshift({
      id: 'cost-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      carId: el('ocCar').value, title, date, amount,
      interval: el('ocInterval').value, multiplier: Math.round(mult),
      endDate: el('ocEnd').value || null, note: '',
    });
    saveDb();
    el('ocTitle').value = ''; el('ocAmount').value = ''; el('ocEnd').value = '';
    msg('costMsg', 'Added “' + title + '”.', false);
    renderAll();
    toast('Cost added');
  });

  function renderReminders() {
    fillCarsSelect(el('remCar'), false);
    const today = todayStrLocal();
    const due = remindersDue(db.reminders, db.cars, db.refuelings, today);
    const dueWrap = el('dueList');
    dueWrap.innerHTML = '';
    el('dueEmpty').hidden = due.length > 0;
    for (const r of due) dueWrap.appendChild(reminderCard(r, true));
    const wrap = el('remList');
    wrap.innerHTML = '';
    for (const r of db.reminders.slice().sort(function (a, b) { return a.createdAt - b.createdAt; })) {
      if (!due.some(function (d) { return d.id === r.id; })) wrap.appendChild(reminderCard(r, false));
    }
  }
  function reminderCard(r, isDue) {
    const car = carById(r.carId);
    const card = elem('div', 'ag-card ag-card-outlined rem-card');
    const head = elem('div', 'rem-head');
    const title = elem('span', 'rem-title', r.title);
    const badge = elem('span', 'ag-badge ' + (isDue ? 'danger-badge' : 'ag-badge-neutral'), isDue ? 'due' : r.unit);
    head.append(title, badge);
    const meta = elem('p', 'ag-caption ag-muted rem-meta',
      (car ? car.name + ' · ' : '') + (r.unit === 'distance' ? 'every ' + r.count + ' ' + unitWord() + ' from ' + r.startMileage : 'every ' + r.count + ' ' + r.unit + ' from ' + fmtDate(r.startDate)) +
      (isDue ? ' · ' + (r.reason || '') : (r.snoozedUntil ? ' · snoozed until ' + fmtDate(r.snoozedUntil) : '')));
    const actions = elem('div', 'card-actions');
    const snooze = elem('button', 'ag-btn ag-btn-tonal', 'Snooze 7d');
    snooze.type = 'button';
    snooze.addEventListener('click', function () {
      const x = db.reminders.find(function (y) { return y.id === r.id; });
      if (x) { x.snoozedUntil = addDays(todayStrLocal(), 7); saveDb(); renderAll(); toast('Snoozed 7 days'); }
    });
    const dismiss = elem('button', 'ag-btn ag-btn-tonal', 'Dismiss');
    dismiss.type = 'button';
    dismiss.addEventListener('click', function () {
      const x = db.reminders.find(function (y) { return y.id === r.id; });
      if (x) { x.dismissed = true; saveDb(); renderAll(); toast('Reminder dismissed'); }
    });
    const del = elem('button', 'ag-btn ag-btn-danger icon-btn', '✕');
    del.type = 'button';
    del.setAttribute('aria-label', 'Delete reminder');
    del.addEventListener('click', async function () {
      const ok = AG && AG.ui && AG.ui.confirm
        ? await AG.ui.confirm({ title: 'Delete this reminder?', message: r.title, ok: 'Delete', destructive: true })
        : confirm('Delete this reminder?');
      if (!ok) return;
      db.reminders = db.reminders.filter(function (x) { return x.id !== r.id; });
      saveDb(); renderAll(); toast('Reminder deleted');
    });
    actions.append(snooze, dismiss, del);
    card.append(head, meta, actions);
    return card;
  }
  el('addRemBtn').addEventListener('click', function () {
    const title = el('remTitle').value.trim();
    const count = parseDecimal(el('remCount').value);
    const car = carById(el('remCar').value);
    if (!title) { msg('remMsg', 'Reminder title is required.', true); return; }
    if (!car) { msg('remMsg', 'Add a car first (Garage tab).', true); return; }
    if (count === null || count <= 0) { msg('remMsg', 'Count/distance must be greater than 0.', true); return; }
    const unit = el('remUnit').value;
    db.reminders.unshift({
      id: 'rem-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      carId: car.id, title, unit, count: Math.round(count),
      startDate: todayStrLocal(), startMileage: currentOdometer(car, db.refuelings),
      dismissed: false, snoozedUntil: null, createdAt: Date.now(),
    });
    saveDb();
    el('remTitle').value = '';
    msg('remMsg', 'Added reminder “' + title + '”.', false);
    renderAll();
    toast('Reminder added');
  });

  // ---- reports ----
  function renderReports() {
    fillCarsSelect(el('repCar'), false);
    const car = carById(el('repCar').value);
    const out = el('exportOut');
    if (!car) {
      el('repFuelSpend').textContent = '—'; el('repOtherSpend').textContent = '—'; el('repPer100').textContent = '—';
      el('repAvgPrice').textContent = '—'; el('repAvgCons').textContent = '—'; el('repDist').textContent = '—';
      el('repNote').textContent = 'Add a car first.';
      if (out) out.textContent = exportCsv(db);
      drawChart([], null);
      renderBalance(null);
      return;
    }
    const fills = db.refuelings.filter(function (r) { return r.carId === car.id; });
    const totals = carTotals(car, db.refuelings, db.costs, todayStrLocal());
    const segs = buildSegments(fills);
    const bal = analyzeBalancing(segs);
    el('repFuelSpend').textContent = money(totals.fuelSpend);
    el('repOtherSpend').textContent = money(totals.otherSpend);
    el('repPer100').textContent = totals.costPer100 !== null ? money(totals.costPer100) : '—';
    el('repAvgPrice').textContent = totals.avgPricePerUnit !== null ? totals.avgPricePerUnit + ' / vol' : '—';
    el('repAvgCons').textContent = bal.avg !== null ? bal.avg + ' L/100' + unitWord() : '—';
    el('repDist').textContent = totals.distance + ' ' + unitWord();
    el('repNote').textContent = 'Total cost ' + money(totals.totalSpend) + ' over ' + totals.distance + ' ' + unitWord() +
      ' (odometer now ' + totals.odometer + '). Recurring costs counted up to today.';
    if (out) out.textContent = exportCsv(db);
    renderBalance(bal);
    drawChart(segs, bal.avg);
  }
  function renderBalance(bal) {
    const wrap = el('balanceList');
    wrap.innerHTML = '';
    if (!bal || !bal.hints.length) {
      el('balanceEmpty').hidden = false;
      return;
    }
    el('balanceEmpty').hidden = true;
    for (const h of bal.hints) {
      const card = elem('div', 'ag-card ag-card-outlined fill-card');
      const head = elem('div', 'fill-head');
      const title = elem('span', 'fill-title', 'Possible missing fill-up before ' + fmtDate(h.segment.toDate));
      head.append(title, elem('span', 'ag-badge danger-badge', h.ratioPct + '% of average'));
      const meta = elem('p', 'ag-caption ag-muted fill-meta',
        h.segment.category + ' segment ' + h.segment.fromMileage + ' → ' + h.segment.toMileage + ' ' + unitWord() +
        ': measured ' + h.segment.consumption + ' vs average ' + bal.avg + ' L/100' + unitWord() +
        '; estimated missing ≈ ' + h.estimatedMissingVolume + ' vol (balanced value used in reports: ' + h.balancedConsumption + ').');
      card.append(head, meta);
      wrap.appendChild(card);
    }
  }
  el('repCar').addEventListener('change', renderReports);
  el('copyExportBtn').addEventListener('click', function () { copyText(exportCsv(db), 'CSV export copied'); });
  el('shareExportBtn').addEventListener('click', async function () {
    const text = exportCsv(db);
    if (AG && AG.device && AG.device.share) await AG.device.share({ title: 'AutuMandu CSV export', text });
    else copyText(text, 'Export copied');
  });

  function drawChart(segments, avg) {
    const cv = el('chart');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const wCss = cv.clientWidth || 320, hCss = cv.clientHeight || 190;
    cv.width = Math.round(wCss * dpr); cv.height = Math.round(hCss * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.documentElement);
    const grid = cs.getPropertyValue('--ag-outline-variant').trim() || '#888';
    const ink = cs.getPropertyValue('--ag-on-surface-variant').trim() || '#888';
    const primary = cs.getPropertyValue('--ag-primary').trim() || '#558B2F';
    ctx.clearRect(0, 0, wCss, hCss);
    const padL = 34, padB = 22, padT = 10, padR = 8;
    const plotW = wCss - padL - padR, plotH = hCss - padT - padB;
    ctx.strokeStyle = grid; ctx.lineWidth = 1; ctx.fillStyle = ink; ctx.font = '10px system-ui, sans-serif';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(wCss - padR, y); ctx.stroke();
    }
    if (!segments || !segments.length) {
      ctx.fillText('No full-tank segments yet — log two full fills for one car.', padL + 4, padT + 16);
      return;
    }
    const maxV = Math.max(...segments.map(function (s) { return s.consumption; }), avg || 0) * 1.15 || 1;
    const bw = Math.max(8, plotW / segments.length - 8);
    segments.forEach(function (s, i) {
      const x = padL + (plotW / segments.length) * i + 4;
      const h = (s.consumption / maxV) * plotH;
      ctx.fillStyle = primary;
      ctx.fillRect(x, padT + plotH - h, bw, h);
      ctx.fillStyle = ink;
      ctx.fillText(Math.round(s.consumption) + '', x, padT + plotH - h - 3);
    });
    if (avg) {
      const y = padT + plotH - (avg / maxV) * plotH;
      ctx.strokeStyle = ink;
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(wCss - padR, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillText('avg ' + avg, padL + 2, Math.max(10, y - 4));
    }
  }
  window.addEventListener('resize', function () { if (currentTab === 'reports') renderReports(); });

  function showTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.tab-panel').forEach(function (p) { p.hidden = p.id !== 'tab-' + tab; });
    document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
      const on = b.dataset.tab === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });
    if (tab === 'reports') renderReports();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.ag-navbar-item').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); if (AG && AG.device && AG.device.haptic) AG.device.haptic('selection'); });
  });
  if (AG && AG.onBack) {
    AG.onBack(function () {
      if (currentTab !== 'garage') { showTab('garage'); return true; }
      return false;
    });
  }

  globalThis.__autumandu = {
    state: function () {
      return { cars: db.cars.length, refuelings: db.refuelings.length, costs: db.costs.length, reminders: db.reminders.length, unit: settings.unit, activeCarId: settings.activeCarId };
    },
  };

  el('fDate').value = todayStrLocal();
  el('ocDate').value = todayStrLocal();
  el('unitSwitch').checked = settings.unit === 'mi';
  renderAll();
  function renderAll() {
    refreshSelects();
    renderGarage();
    renderFillups();
    renderCosts();
    renderReminders();
    renderReports();
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
