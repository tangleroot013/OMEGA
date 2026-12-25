// PA Rating Dashboard — namespace-isolated ACA dashboard keyed to canonical
// rating_area_id (RA1–RA9) and county_fips (42XXX) keys. Geography derived
// from the PID/CMS mapping in the brief; FIPS codes follow PA's alphabetical
// odd-number assignment (42001 Adams … 42133 York). Documented PY2027 cases
// (requested→approved, crosswalk, carrier counts) come from the research
// text; benchmark/enrollment figures are deterministic SAMPLE seeds, labeled
// as such. Dark-pattern detectors mirror the research harness. Offline.

import { mountDarkPatternPrevalenceUI } from './dark_pattern_prevalence_view.js';

const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const RA_MEMBERSHIP = {
  RA1: ['Clarion', 'Crawford', 'Erie', 'Forest', 'McKean', 'Mercer', 'Venango', 'Warren'],
  RA2: ['Cameron', 'Elk', 'Potter'],
  RA3: ['Bradford', 'Carbon', 'Clinton', 'Lackawanna', 'Luzerne', 'Lycoming', 'Monroe', 'Pike', 'Sullivan', 'Susquehanna', 'Tioga', 'Wayne', 'Wyoming'],
  RA4: ['Allegheny', 'Armstrong', 'Beaver', 'Butler', 'Fayette', 'Greene', 'Indiana', 'Lawrence', 'Washington', 'Westmoreland'],
  RA5: ['Bedford', 'Blair', 'Cambria', 'Clearfield', 'Huntingdon', 'Jefferson', 'Somerset'],
  RA6: ['Centre', 'Columbia', 'Lehigh', 'Mifflin', 'Montour', 'Northampton', 'Northumberland', 'Schuylkill', 'Snyder', 'Union'],
  RA7: ['Adams', 'Berks', 'Lancaster', 'York'],
  RA8: ['Bucks', 'Chester', 'Delaware', 'Montgomery', 'Philadelphia'],
  RA9: ['Cumberland', 'Dauphin', 'Franklin', 'Fulton', 'Juniata', 'Lebanon', 'Perry'],
};
export const RA_LABELS = {
  // Editorial labels aligned to Keystone_Health data/reference/rating_area_counties.csv
  // (except RA6, which keeps the brief's canonical label).
  RA1: 'Northwest', RA2: 'North Central', RA3: 'Northeast / Poconos',
  RA4: 'Pittsburgh metro / Western PA', RA5: 'Alleghenies / Central West',
  RA6: 'Central / Lehigh Valley', RA7: 'South Central (Adams, Berks, Lancaster, York)',
  RA8: 'Philadelphia metro', RA9: 'Cumberland Valley / Capital region',
};
const COUNTIES_ALPHA = [
  'Adams', 'Allegheny', 'Armstrong', 'Beaver', 'Bedford', 'Berks', 'Blair', 'Bradford', 'Bucks', 'Butler',
  'Cambria', 'Cameron', 'Carbon', 'Centre', 'Chester', 'Clarion', 'Clearfield', 'Clinton', 'Columbia', 'Crawford',
  'Cumberland', 'Dauphin', 'Delaware', 'Elk', 'Erie', 'Fayette', 'Forest', 'Franklin', 'Fulton', 'Greene',
  'Huntingdon', 'Indiana', 'Jefferson', 'Juniata', 'Lackawanna', 'Lancaster', 'Lawrence', 'Lebanon', 'Lehigh', 'Luzerne',
  'Lycoming', 'McKean', 'Mercer', 'Mifflin', 'Monroe', 'Montgomery', 'Montour', 'Northampton', 'Northumberland', 'Perry',
  'Philadelphia', 'Pike', 'Potter', 'Schuylkill', 'Snyder', 'Somerset', 'Sullivan', 'Susquehanna', 'Tioga', 'Union',
  'Venango', 'Warren', 'Washington', 'Wayne', 'Westmoreland', 'Wyoming', 'York',
];
export function buildGeography() {
  const raByCounty = new Map();
  for (const [ra, counties] of Object.entries(RA_MEMBERSHIP)) for (const c of counties) raByCounty.set(c, ra);
  return COUNTIES_ALPHA.map((name, i) => ({
    county_name: name,
    county_fips: '42' + String(1 + i * 2).padStart(3, '0'),
    rating_area_id: raByCounty.get(name) || '',
    rating_area_label: RA_LABELS[raByCounty.get(name)] || '',
  }));
}
export const GEOGRAPHY = buildGeography();

export const ISSUERS_BY_RA = {
  RA1: ['Highmark Inc.', 'UPMC Health Options Inc.', 'Ambetter Health of Pennsylvania', 'UnitedHealthcare of PA'],
  RA2: ['Geisinger Health Plan', 'Highmark Inc.', 'UPMC Health Options Inc.'],
  RA3: ['Geisinger Health Plan', 'Highmark Inc.', 'Capital Advantage Assurance Co.', 'Ambetter Health of Pennsylvania'],
  RA4: ['Highmark Inc.', 'UPMC Health Options Inc.', 'Aetna (sample)', 'UnitedHealthcare of PA (sample)'],
  RA5: ['Geisinger Health Plan', 'Highmark Inc.', 'Capital Advantage Assurance Co.', 'Ambetter Health of Pennsylvania'],
  RA6: ['Ambetter Health of Pennsylvania', 'Capital Advantage Assurance Co.', 'Geisinger Health Plan', 'Highmark Inc.', 'Oscar Health Plan of PA', 'UPMC Health Options Inc.'],
  RA7: ['Capital Advantage Assurance Co.', 'Highmark Inc.', 'Geisinger Health Plan', 'Oscar Health Plan of PA'],
  RA8: ['Independence Blue Cross (sample)', 'Keystone Health Plan East', 'QCC Insurance Company', 'Health Partners Plans Inc.', 'Ambetter Health of Pennsylvania', 'Oscar Health Plan of PA'],
  RA9: ['Capital Advantage Assurance Co.', 'Geisinger Health Plan', 'Highmark Inc.', 'Keystone Health Plan Central', 'UPMC Health Options Inc.'],
};
// Documented PY2027 cases from the research text (PID-reported).
export const DOCUMENTED_CASES = [
  // Precise values parsed from the PID PY2027 HTML table (2026-12-16 snapshot);
  // full 31-row parse in tools/pid_py2027_table.csv.
  { issuer_name: 'Health Partners Plans Inc.', rating_area_id: 'RA8', requested_pct: 15.90, approved_pct: 18.35, crosswalk_tier_downgrade: false, area_issuer_count: 6, county_issuer_count: 6 },
  { issuer_name: 'Keystone Health Plan East', rating_area_id: 'RA8', requested_pct: 14.68, approved_pct: 15.98, crosswalk_tier_downgrade: false, area_issuer_count: 6, county_issuer_count: 6 },
  { issuer_name: 'QCC Insurance Company', rating_area_id: 'RA8', requested_pct: 19.88, approved_pct: 21.31, crosswalk_tier_downgrade: false, area_issuer_count: 6, county_issuer_count: 6 },
  { issuer_name: 'Ambetter Health of Pennsylvania Inc.', rating_area_id: 'RA6', requested_pct: 40.90, approved_pct: 35.13, crosswalk_tier_downgrade: false, area_issuer_count: 6, county_issuer_count: 3 },
  { issuer_name: 'Keystone Health Plan Central', rating_area_id: 'RA9', requested_pct: 33.83, approved_pct: 33.39, crosswalk_tier_downgrade: false, area_issuer_count: 5, county_issuer_count: 2 },
  { issuer_name: 'UnitedHealthcare of PA (Small Group Crosswalk)', rating_area_id: 'RA1', requested_pct: 8.00, approved_pct: 1.84, crosswalk_tier_downgrade: true, area_issuer_count: 4, county_issuer_count: 1 },
];
export const ENDPOINTS = [
  { name: 'PID ACA Health Rate Filings (PY2027)', url: 'https://www.pa.gov/agencies/insurance/posted-filings-reports-company-orders/posted-product-and-rate-filings/aca-health-rate-filings', note: 'Requested vs approved %, coverage maps, SERFF/PDF memoranda. Unstructured HTML — expect fragile scraping.' },
  { name: 'CMS Rate Review data (Worksheets I–III, 2027 SRP ZIP)', url: 'https://www.cms.gov/marketplace/resources/data/rate-review-data', note: 'URRT CSVs incl. SBEs like PA. Updated 2026-10-30 per research.' },
  { name: 'CMS Exchange/SBE Public Use Files', url: 'https://www.cms.gov/marketplace/resources/data/public-use-files', note: 'Use the SBE PUF for Pennie/PA — the standard FFE Exchange PUF excludes SBEs (zero PA rows trap).' },
];
export const FAILURE_MODES = [
  { mode: 'SBE PUF routing trap', detail: 'Standard Exchange PUFs exclude State-Based Exchanges — StateCode=PA returns 0 rows silently. Assert pa_row_count > 0.' },
  { mode: 'Unstructured pa.gov grids', detail: 'Post-migration HTML blocks, malformed rows, rowspan shifts. Parse statefully; cross-validate vs URRT CSVs.' },
  { mode: 'WAF / TLS / truncation', detail: 'Browser UA required (403 otherwise); verify Content-Length and testzip() on streamed ZIPs.' },
  { mode: 'Issuer entity fragmentation', detail: 'Highmark/Geisinger/Keystone split across subsidiaries — join on HIOS Issuer/Plan IDs, not display names.' },
  { mode: 'Partial-county over-attribution', detail: 'Area-listed carriers may serve only some counties — resolve at county FIPS via Service Area PUF.' },
];

function hashStr(s) {
  let h = 0;
  const t = String(s || '');
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
  return h;
}
export function enrolleeFor(county) {
  const name = typeof county === 'string' ? county : county.county_name;
  if (name === 'Philadelphia') return 185000;
  if (name === 'Allegheny') return 128500;
  return 700 + (hashStr(name) % 36000);
}
export function benchmarkFor(issuer, ratingAreaId) {
  return 360 + (hashStr(issuer + '|' + ratingAreaId) % 340);
}
export function sampleChangeFor(issuer, ratingAreaId) {
  return Math.round((((hashStr(ratingAreaId + '|' + issuer) % 210) - 30)) ) / 10;
}
function normIssuer(s) {
  return String(s || '').toLowerCase().replace(/\b(inc|co|company|llc|corp)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
export function documentedFor(issuer, ratingAreaId) {
  const n = normIssuer(issuer);
  return DOCUMENTED_CASES.find(c =>
    c.rating_area_id === ratingAreaId &&
    (normIssuer(c.issuer_name) === n || normIssuer(c.issuer_name).startsWith(n) || n.startsWith(normIssuer(c.issuer_name)))
  ) || null;
}
export function planFactsForArea(ratingAreaId) {
  const issuers = ISSUERS_BY_RA[ratingAreaId] || [];
  return issuers.map(issuer => ({
    issuer_name: issuer,
    rating_area_id: ratingAreaId,
    plan_year: 2027,
    market_type: 'Individual',
    metal_tiers: ['Bronze', 'Silver', 'Gold'],
    benchmark_silver_rate: benchmarkFor(issuer, ratingAreaId),
    sample_change_pct: sampleChangeFor(issuer, ratingAreaId),
    documented: documentedFor(issuer, ratingAreaId),
  }));
}
export function detectDarkPatterns(records) {
  const findings = [];
  for (const row of records || []) {
    const issuer = row.issuer_name || 'UNKNOWN';
    const area = row.rating_area_id || 'UNKNOWN';
    const req = Number(row.requested_pct) || 0;
    const app = Number(row.approved_pct) || 0;
    if (app > req) findings.push({ pattern: 'UPWARD_REGULATORY_REVISION', issuer, rating_area: area, detail: `Approved ${app}% exceeded request ${req}% by +${Math.round((app - req) * 10) / 10}%.` });
    if (app >= 25) findings.push({ pattern: 'EXTREME_RATE_SHOCK', issuer, rating_area: area, detail: `Approved hike ${app}% compounds the post-subsidy-expiry cliff.` });
    if (row.crosswalk_tier_downgrade) findings.push({ pattern: 'TIER_DOWNGRADE_CROSSWALK', issuer, rating_area: area, detail: 'Nominal delta masks a forced Silver/Gold → Bronze deductible shift.' });
    const areaCount = Number(row.area_issuer_count) || 0;
    const countyCount = row.county_issuer_count === undefined ? areaCount : Number(row.county_issuer_count) || 0;
    if (areaCount >= 3 && countyCount <= 1) findings.push({ pattern: 'RATING_AREA_MONOPOLY_MASK', issuer, rating_area: area, detail: `Area reports ${areaCount} carriers, but the county has ${countyCount}.` });
    if ((Number(row.subsidiary_spread_pct) || 0) > 15) findings.push({ pattern: 'SUBSIDIARY_PRICE_SPREAD', issuer, rating_area: area, detail: `Sister-entity spread ${row.subsidiary_spread_pct}% exceeds the 15% steering threshold (sample field).` });
  }
  return findings;
}
export function auditStatusForArea(ratingAreaId) {
  const cases = DOCUMENTED_CASES.filter(c => c.rating_area_id === ratingAreaId);
  const findings = detectDarkPatterns(cases);
  const flagged = findings.some(f => f.pattern === 'UPWARD_REGULATORY_REVISION' || f.pattern === 'TIER_DOWNGRADE_CROSSWALK');
  if (flagged) return 'Flagged';
  if (cases.length) return 'Verified';
  return 'Pending';
}
export function countiesForArea(ratingAreaId) {
  if (!ratingAreaId || ratingAreaId === 'ALL') return [...GEOGRAPHY];
  return GEOGRAPHY.filter(g => g.rating_area_id === ratingAreaId);
}
export function kpisFor(scope) {
  const s = scope || {};
  const counties = s.countyFips
    ? GEOGRAPHY.filter(g => g.county_fips === s.countyFips)
    : countiesForArea(s.areaId);
  const areas = [...new Set(counties.map(c => c.rating_area_id))];
  const facts = areas.flatMap(ra => planFactsForArea(ra));
  const cases = DOCUMENTED_CASES.filter(c => areas.includes(c.rating_area_id));
  const benchmark = facts.length ? Math.round(facts.reduce((sum, f) => sum + f.benchmark_silver_rate, 0) / facts.length) : null;
  const delta = cases.length
    ? Math.round((cases.reduce((sum, c) => sum + c.approved_pct, 0) / cases.length) * 10) / 10
    : facts.length ? Math.round((facts.reduce((sum, f) => sum + f.sample_change_pct, 0) / facts.length) * 10) / 10 : null;
  return {
    carriers: facts.length,
    benchmark,
    avgChangePct: delta,
    deltaSource: cases.length ? `documented cases (${cases.length})` : 'sample seed',
    enrollment: counties.reduce((sum, c) => sum + enrolleeFor(c), 0),
    counties: counties.length,
    areas,
  };
}
function normCountyName(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+county$/, '').replace(/\s+/g, ' ');
}
export function validateCountyLookup(input) {
  const t = String(input ?? '').trim();
  if (!t) return { ok: false, kind: 'empty', warning: 'Enter a county name, a 42XXX FIPS code, or a ZIP to check.' };
  if (/^\d{5}$/.test(t)) {
    if (t.startsWith('42')) {
      const hit = GEOGRAPHY.find(g => g.county_fips === t);
      if (hit) return { ok: true, kind: 'fips', county: hit };
      return { ok: false, kind: 'fips-unmapped', warning: `FIPS ${t} is not a mapped PA county in dim_pa_geography — no default applied.` };
    }
    return { ok: false, kind: 'zip-ambiguous', warning: `ZIP ${t} is not resolved here: PA ZIPs span county lines, so this needs a ZIP→county crosswalk. Pick the county (or its 42XXX FIPS) instead — no area was assumed.` };
  }
  const key = normCountyName(t);
  const exact = GEOGRAPHY.find(g => normCountyName(g.county_name) === key);
  if (exact) return { ok: true, kind: 'name', county: exact };
  const partial = GEOGRAPHY.filter(g => normCountyName(g.county_name).includes(key) || key.includes(normCountyName(g.county_name)));
  if (partial.length === 1) return { ok: false, kind: 'ambiguous', warning: `“${t}” looks like ${partial[0].county_name} (${partial[0].county_fips}, ${partial[0].rating_area_id}) — not auto-selected; confirm the exact county.`, candidates: partial };
  if (partial.length > 1) return { ok: false, kind: 'ambiguous', warning: `“${t}” matches ${partial.length} counties (${partial.slice(0, 5).map(g => g.county_name).join(', ')}…) — ambiguous, no default applied.`, candidates: partial };
  return { ok: false, kind: 'unmapped', warning: `“${t}” is not in dim_pa_geography (67 PA counties) — unmapped lookups warn instead of defaulting to an area.` };
}
export function formatCount(n) {
  return Math.trunc(Number(n) || 0).toLocaleString('en-US');
}
export function formatMoney(n) {
  return '$' + formatCount(Math.round(Number(n) || 0));
}

// ------------------------------------------------- dark-pattern guard (JS mirror of dark_pattern_guard.py)
// Pure-JS SHA-256 (same implementation family as Keystone Health Beta) for canonical record hashes.
function _utf8(str) {
  const s = String(str ?? '');
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
  const enc = unescape(encodeURIComponent(s));
  const out = new Uint8Array(enc.length);
  for (let i = 0; i < enc.length; i++) out[i] = enc.charCodeAt(i);
  return out;
}
const _SHA_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
];
function _rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
export function sha256Hex(input) {
  // Single implementation: _sha256Bytes (archive section below; function
  // declarations hoist, so the forward reference is safe).
  return [..._sha256Bytes(input)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const VAGUE_RATIONALE_TOKENS = new Set(['','OTHER','OTHERS','N/A','NA','NONE','MISC','MISCELLANEOUS','UNKNOWN','TBD','SEE NOTES','GENERAL']);
export const RISK_TOKENS = ['EXPIRED', 'NON_COVERED', 'WAIVED', 'CARC-50', 'CARC-96'];
export function isVagueReason(reason) {
  const norm = String(reason ?? '').trim().toUpperCase();
  return norm.length <= 5 || VAGUE_RATIONALE_TOKENS.has(norm);
}
export function canonicalRecordHash(rec) {
  const payload = [
    String(rec.claim_id || '').trim(),
    String(rec.insurer_name || '').trim().toUpperCase(),
    String(rec.service_date || '').trim(),
    String(rec.medical_code || '').trim().toUpperCase(),
    Number(rec.billed_amount || 0).toFixed(2),
    Number(rec.allowed_amount || 0).toFixed(2),
    Number(rec.paid_amount || 0).toFixed(2),
    String(rec.carc_code || '').trim().toUpperCase(),
    String(rec.rules_version || 'PY2027-v1').trim(),
  ].join('|');
  return sha256Hex(payload);
}
export function safeLinearScan(text, tokens, maxInputChars) {
  const t = String(text ?? '');
  const limit = Math.trunc(Number(maxInputChars) || 16384);
  if (t.length > limit) return { timedOrOversized: true, matched: [], redosTriggered: true };
  const upper = t.toUpperCase();
  const matched = [];
  for (const raw of tokens || []) {
    const tok = String(raw || '').trim().toUpperCase();
    if (tok && upper.includes(tok)) matched.push(tok);
  }
  return { timedOrOversized: false, matched, redosTriggered: false };
}
export function madConsensus(values, target) {
  const vals = (values || []).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (vals.length < 4) return { flagged: false, votes: 0, reason: 'insufficient_sample' };
  const n = vals.length, mid = Math.floor(n / 2);
  const median = n % 2 === 1 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  const devs = vals.map(v => Math.abs(v - median)).sort((a, b) => a - b);
  const mad = n % 2 === 1 ? devs[mid] : (devs[mid - 1] + devs[mid]) / 2;
  const q1 = vals[Math.floor(n / 4)];
  const q3 = vals[Math.floor((3 * n) / 4)];
  const upperFence = q3 + 1.5 * (q3 - q1);
  const p95 = vals[Math.min(n - 1, Math.ceil(0.95 * n) - 1)];
  const tgt = Number(target) || 0;
  const madDegenerate = mad === 0;
  let scaledMad = 0;
  let effectiveMad = mad;
  if (madDegenerate) {
    const meanAd = vals.reduce((s, v) => s + Math.abs(v - median), 0) / n;
    scaledMad = meanAd * 1.2533;
    effectiveMad = scaledMad;
  }
  let votes = 0;
  if (effectiveMad > 0 && Math.abs((0.6745 * (tgt - median)) / effectiveMad) > 3.5) votes++;
  if (upperFence > 0 && tgt > upperFence) votes++;
  if (p95 > 0 && tgt > p95 * 2.5) votes++;
  return { flagged: votes >= 2, votes, median, mad, madDegenerate, scaledMad, iqrUpper: upperFence, p95 };
}
export function auditClaimJs(rec, peerBilled, seenHashes) {
  const hits = [];
  const carc = String(rec.carc_code || '').trim().toUpperCase();
  const base = { insurer_name: rec.insurer_name, service_date: rec.service_date, medical_code: String(rec.medical_code || '').toUpperCase(), carc_code: carc };
    const add = (trap_category, signal_code, message, redos_flag, metadata) => hits.push({ trap_category, signal_code, ...base, redos_flag: !!redos_flag, message, metadata: metadata || {} });
  const hash = canonicalRecordHash(rec);
  const seen = seenHashes instanceof Set ? seenHashes : new Set(seenHashes || []);
  if (seen.has(hash)) add('REPLAY_DUP', 'REPLAY_DUPLICATE_PAYLOAD', `Duplicate record hash ${hash.slice(0, 12)} re-submitted`, false, { claim_id: rec.claim_id, hash });
  else seen.add(hash);
  const billed = Number(rec.billed_amount) || 0, allowed = Number(rec.allowed_amount) || 0, paid = Number(rec.paid_amount) || 0;
  if (billed < 0 || allowed < 0 || paid < 0) add('OUTLIER_FLOOD', 'NEGATIVE_MONETARY_FIELD', `Negative amount detected: billed=${billed}, allowed=${allowed}, paid=${paid}`, false);
  else if (!(paid <= allowed && allowed <= billed)) add('OUTLIER_FLOOD', 'MONETARY_ORDER_VIOLATION', `Order violation paid(${paid}) <= allowed(${allowed}) <= billed(${billed}) failed`, false);
  const vague = isVagueReason(rec.denial_reason || '');
  if (allowed > 0 && paid === 0 && (!carc || vague)) {
    add('ZERO_PAYMENT', 'PA_ZERO_PAYMENT_UNCLASSIFIED', !carc ? 'Allowed amount > 0 with paid == 0 and missing formal CARC denial code' : 'Allowed amount > 0 with paid == 0 behind a vague/short rationale despite a CARC code (masking)', false);
  }
  const normReason = String(rec.denial_reason || '').trim().toUpperCase();
  if ((carc || normReason) && vague) {
    add('CARC_MASKING', 'VAGUE_DENIAL_RATIONALE', `Denial rationale too short or vague: ${JSON.stringify(rec.denial_reason || '')}`, false);
    if (!carc) hits[hits.length - 1].carc_code = 'UNSPECIFIED';
  }
  const scan = safeLinearScan(rec.raw_narrative || '', RISK_TOKENS);
  if (scan.redosTriggered || scan.timedOrOversized) {
    add('REDOS', 'REDOS_BACKTRACK_GUARD', `Narrative guard triggered on claim ${rec.claim_id} (len=${String(rec.raw_narrative || '').length}, matched=${JSON.stringify(scan.matched)})`, true);
  }
  const svcOk = /^\d{4}-\d{2}-\d{2}$/.test(String(rec.service_date || ''));
  const eff = String(rec.rule_effective_date || '2026-01-01');
  const exp = String(rec.rule_expiration_date || '2026-12-31');
  if (!svcOk || !/^\d{4}-\d{2}-\d{2}$/.test(eff) || !/^\d{4}-\d{2}-\d{2}$/.test(exp)) {
    add('TEMPORAL_MISMATCH', 'INVALID_SERVICE_DATE', `Unparseable ISO date: ${JSON.stringify(rec.service_date || '')}`, false);
  } else if (!(eff <= String(rec.service_date) && String(rec.service_date) <= exp)) {
    add('TEMPORAL_MISMATCH', 'RULE_WINDOW_MISMATCH', `Service date ${rec.service_date} outside rule window [${eff}, ${exp}] (${rec.rules_version || 'PY2027-v1'})`, false);
  }
  if (Array.isArray(peerBilled) && peerBilled.length) {
    if (peerBilled.length < 4) {
      add('OUTLIER_FLOOD', 'INSUFFICIENT_BASELINE', `Peer baseline too small to score (n=${peerBilled.length} < 4); cell not scored rather than silently skipped`, false, { peer_count: peerBilled.length });
    }
    const cons = madConsensus(peerBilled, billed);
    if (cons.madDegenerate) {
      add('OUTLIER_FLOOD', 'MAD_DEGENERATE', `MAD collapsed to 0 (over half the cell shares one value); scaled MeanAD substitute=${Math.round(cons.scaledMad * 100) / 100} applied`, false, cons);
    }
    if (cons.flagged) add('OUTLIER_FLOOD', 'CONSENSUS_OUTLIER_FLAG', `Multi-method consensus flagged billed=${billed}`, false, cons);
  }
  return { hits, hash, seen };
}
export function loudBanner(hit) {
  const prefix = (hit.redos_flag || hit.carc_code) ? 'REDOS/CARC' : hit.trap_category;
  return `[LOUD_TRAP_ALERT][${prefix}][${hit.signal_code}] insurer=${JSON.stringify(hit.insurer_name)} date=${hit.service_date} code=${hit.medical_code} carc=${hit.carc_code || 'NONE'} :: ${hit.message}`;
}

export function cellKeyOf(insurer, serviceDate, code) {
  return `${insurer}|${String(serviceDate || '').slice(0, 7)}|${code}`;
}
export function applyPublicSuppression(rows, eligible) {
  const elig = eligible || {};
  const list = rows || [];
  const nFor = (r) => Math.trunc(Number(elig[cellKeyOf(r.insurer_name, r.service_date, r.medical_code)]) || 0);
  const suppressed = new Set(list.filter(r => nFor(r) < 11).map(r => cellKeyOf(r.insurer_name, r.service_date, r.medical_code)));
  const groups = new Map();
  for (const r of list) {
    const gk = `${r.insurer_name}|${String(r.service_date || '').slice(0, 7)}`;
    if (!groups.has(gk)) groups.set(gk, []);
    groups.get(gk).push(r);
  }
  for (const groupItems of groups.values()) {
    const supCells = new Set(groupItems.filter(r => suppressed.has(cellKeyOf(r.insurer_name, r.service_date, r.medical_code))).map(r => cellKeyOf(r.insurer_name, r.service_date, r.medical_code)));
    const visItems = groupItems.filter(r => !suppressed.has(cellKeyOf(r.insurer_name, r.service_date, r.medical_code)));
    const visCells = new Set(visItems.map(r => cellKeyOf(r.insurer_name, r.service_date, r.medical_code)));
    if (supCells.size === 1 && visCells.size >= 2) {
      const smallest = visItems.reduce((a, b) => (nFor(a) <= nFor(b) ? a : b));
      suppressed.add(cellKeyOf(smallest.insurer_name, smallest.service_date, smallest.medical_code));
    }
  }
  const visible = list.filter(r => !suppressed.has(cellKeyOf(r.insurer_name, r.service_date, r.medical_code)))
    .map(r => {
      const n = nFor(r);
      return { ...r, eligible_claims: n, prevalence_rate: n >= 11 ? Math.round((r.hit_count / n) * 10000) / 10000 : null };
    });
  return { visible, suppressedCells: suppressed.size, suppressedKeys: suppressed };
}

// ------------------------------------------------------------ source archives
// Every ping/fetch/download/upload is timestamped + SHA-256 hashed.
// Content itself is never stored — only its hash. URLs/notes are anonymized:
// query strings dropped, emails/phones/token params/long identifiers redacted,
// pseudonym hashes truncated. The hash column preserves verifiability.
export const ARCHIVE_SOURCES = ['PID (pa.gov)', 'CMS SBE PUF', 'CMS Rate Review PUF', 'Pennie', 'PA DHS', 'Local seed / dashboard', 'Other'];
export const ARCHIVE_ACTIONS = ['ping', 'fetch', 'download', 'upload', 'manual'];
function _sha256Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : _utf8(input);
  let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
  const bitHi = Math.floor((bytes.length * 8) / 4294967296), bitLo = (bytes.length * 8) >>> 0;
  const paddedLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const msg = new Uint8Array(paddedLen); msg.set(bytes); msg[bytes.length] = 0x80;
  const dv = new DataView(msg.buffer); dv.setUint32(paddedLen - 8, bitHi); dv.setUint32(paddedLen - 4, bitLo);
  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = (_rotr(w[i-15],7) ^ _rotr(w[i-15],18) ^ (w[i-15] >>> 3)) >>> 0;
      const s1 = (_rotr(w[i-2],17) ^ _rotr(w[i-2],19) ^ (w[i-2] >>> 10)) >>> 0;
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
    for (let i = 0; i < 64; i++) {
      const S1 = (_rotr(e,6) ^ _rotr(e,11) ^ _rotr(e,25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + _SHA_K[i] + w[i]) >>> 0;
      const S0 = (_rotr(a,2) ^ _rotr(a,13) ^ _rotr(a,22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
    }
    h0=(h0+a)>>>0; h1=(h1+b)>>>0; h2=(h2+c)>>>0; h3=(h3+d)>>>0; h4=(h4+e)>>>0; h5=(h5+f)>>>0; h6=(h6+g)>>>0; h7=(h7+h)>>>0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  [h0,h1,h2,h3,h4,h5,h6,h7].forEach((v, i) => odv.setUint32(i * 4, v));
  return out;
}
export function hmacSha256Hex(secret, message) {
  let key = _utf8(secret ?? '');
  if (key.length > 64) key = _sha256Bytes(key);
  const block = new Uint8Array(64); block.set(key);
  const msgBytes = _utf8(message ?? '');
  const inner = new Uint8Array(64 + msgBytes.length);
  const outerPad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) { inner[i] = block[i] ^ 0x36; outerPad[i] = block[i] ^ 0x5c; }
  inner.set(msgBytes, 64);
  const innerHash = _sha256Bytes(inner);
  const outer = new Uint8Array(96); outer.set(outerPad); outer.set(innerHash, 64);
  return [..._sha256Bytes(outer)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function _hmacOrMarker(sec, label, value) {
  if (sec && String(sec).length >= 8) return `${label}_HMAC_` + hmacSha256Hex(sec, String(value)).slice(0, 8).toUpperCase();
  return `[REDACTED-${label}]`;
}
export function anonText(input, hmacSecret) {
  let s = String(input ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ');
  // Decode percent-encoding (up to 3 layers, until stable) so single- and
  // double-encoded secrets/PII match the literal patterns below.
  for (let i = 0; i < 3; i++) {
    try {
      const d = decodeURIComponent(s);
      if (d === s) break;
      s = d;
    } catch (e) { break; }
  }
  const sub = (label, value) => _hmacOrMarker(hmacSecret, label, value);
  s = s.replace(/\b\d{3}-\d{2}-\d{4}\b/g, (m) => sub('SSN', m));
  s = s.replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, (m) => sub('DOB', m));
  s = s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, (m) => sub('EMAIL', m));
  s = s.replace(/\b(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b/g, (m) => sub('PHONE', m));
  s = s.replace(/([?&](?:token|access_token|key|auth|secret|password|passwd|signature|sig|api[-_]?key)=)[^&\s]+/gi, '$1***');
  s = s.replace(/\b(token|access_token|api[-_]?key|secret|password|passwd|auth|signature|sig)=[^\s&]+/gi, '$1=***');
  s = s.replace(/\bBearer\s+\S+/gi, 'Bearer [REDACTED-TOKEN]');
  s = s.replace(/(PSEUDO_(?:[A-Za-z0-9_-]+_)?)[0-9A-Fa-f]{8,}/g, (m, p1) => p1 + m.slice(p1.length, p1.length + 8) + '…');
  s = s.replace(/\bCLM-[A-Z0-9][A-Z0-9-]{5,}\b/g, (m) => sub('CLAIM', m));
  s = s.replace(/\b(member(?:\s*(?:id|no\.?|number))?[:#\s]+)([A-Z0-9][A-Z0-9-]{5,})/gi, (m, p1, p2) => p1 + sub('MEMBER', p2));
  s = s.replace(/\b((?:full\s+)?name|patient\s+name|member\s+name)[:=]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/g, (m, p1, p2) => `${p1}: ${sub('NAME', p2)}`);
  s = s.replace(/\b[A-Za-z0-9_\-]{32,}\b/g, (m) => m.slice(0, 8) + '…[HASHED]');
  return s;
}
export const GENESIS_HASH = '0'.repeat(64);
export function anonUrl(url, hmacSecret) {
  const raw = String(url ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      let path = u.pathname;
      try { path = decodeURIComponent(path); } catch (e) { /* keep raw path */ }
      path = anonText(path, hmacSecret).replace(/\/(users?|members?|patients?|people|persons)\/[^/]+/gi, '/$1/[REDACTED-PERSON]');
      return u.origin + path;
    }
    if (u.protocol === 'file:') {
      let p = u.pathname;
      try { p = decodeURIComponent(p); } catch (e) { /* keep raw path */ }
      return 'file://' + anonText(p, hmacSecret).replace(/\/(users?|members?|patients?|people|persons)\/[^/]+/gi, '/$1/[REDACTED-PERSON]');
    }
    return u.protocol + '//[REDACTED-HOST]';
  } catch (e) {
    return anonText(raw.split(/[?#]/)[0].replace(/([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)[^/@\s]+@/g, '$1'), hmacSecret);
  }
}
function entryHashInput(e) {
  return [e.prev_hash || GENESIS_HASH, e.ts, e.source, e.action, e.url, e.note, e.actor || '', e.content_sha256 || '', e.size === null || e.size === undefined ? '' : String(e.size)].join('|');
}
export function makeArchiveEntry(fields, prevHash) {
  const f = fields || {};
  const ts = f.ts || new Date().toISOString();
  const source = String(f.source || 'Other');
  const action = ARCHIVE_ACTIONS.includes(f.action) ? f.action : 'manual';
  const url = anonUrl(f.url || '', f.hmacSecret);
  const note = anonText(f.note || '', f.hmacSecret);
  const actor = anonText(f.actor || 'local-user', f.hmacSecret);
  const contentProvided = f.content !== undefined && f.content !== null;
  const contentSha = contentProvided ? sha256Hex(String(f.content)) : null;
  const size = contentProvided ? _utf8(String(f.content)).length : null;
  const entry = {
    id: '', ts, source, action, url, note, actor,
    sha256: contentSha || sha256Hex(`${source}|${action}|${url}|${ts}`),
    content_sha256: contentSha,
    content_provided: contentProvided,
    prev_hash: prevHash || GENESIS_HASH,
    entry_hash: '',
    size,
    has_content_hash: contentProvided,
  };
  entry.entry_hash = sha256Hex(entryHashInput(entry));
  entry.id = 'arc-' + entry.entry_hash.slice(0, 12) + '-' + ts.replace(/[^0-9]/g, '').slice(0, 10);
  return entry;
}
export function appendArchive(listNewestFirst, fields) {
  const base = Array.isArray(listNewestFirst) ? listNewestFirst : [];
  const prev = (base[0] && base[0].entry_hash) || GENESIS_HASH;
  const entry = makeArchiveEntry(fields, prev);
  return [entry, ...base].slice(0, 200);
}
export function verifyArchiveChain(listNewestFirst) {
  const list = [...(Array.isArray(listNewestFirst) ? listNewestFirst : [])].reverse();
  const issues = [];
  let prev = null;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!/^[0-9a-f]{64}$/.test(e.prev_hash || '')) { issues.push(`entry ${i}: bad prev_hash`); break; }
    if (prev !== null && e.prev_hash !== prev) { issues.push(`entry ${i}: prev_hash link broken`); break; }
    if (sha256Hex(entryHashInput(e)) !== e.entry_hash) { issues.push(`entry ${i}: entry_hash mismatch (tampered?)`); break; }
    prev = e.entry_hash;
  }
  return { ok: issues.length === 0, count: list.length, issues, tip: list.length ? list[list.length - 1].entry_hash : GENESIS_HASH };
}
export function migrateArchives(listNewestFirst) {
  // One-time upgrade of pre-chain entries: rebuild prev_hash/entry_hash over
  // the already-sanitized stored fields in chronological order. Original
  // content digests/sizes are preserved; ids are re-derived from entry_hash.
  const chrono = [...(Array.isArray(listNewestFirst) ? listNewestFirst : [])].reverse();
  let prev = GENESIS_HASH;
  const out = chrono.map(e => {
    const migrated = {
      ...e,
      actor: e.actor || 'local-user',
      prev_hash: prev,
      content_sha256: e.content_sha256 !== undefined ? e.content_sha256 : (e.has_content_hash ? e.sha256 : null),
      content_provided: e.content_provided !== undefined ? !!e.content_provided : !!e.has_content_hash,
    };
    migrated.entry_hash = sha256Hex(entryHashInput(migrated));
    migrated.id = 'arc-' + migrated.entry_hash.slice(0, 12) + '-' + String(migrated.ts || '').replace(/[^0-9]/g, '').slice(0, 10);
    prev = migrated.entry_hash;
    return migrated;
  });
  return out.reverse();
}
export function filterArchives(list, query) {
  const base = Array.isArray(list) ? list : [];
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return [...base];
  return base.filter(a => `${a.source} ${a.action} ${a.url} ${a.sha256} ${a.entry_hash || ''} ${a.actor || ''} ${a.note}`.toLowerCase().includes(q));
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
  let selectedArea = 'RA6';
  let selectedCountyFips = '';
  let selectedYear = '2027';
  let showAllEnroll = false;
  let currentTab = 'dash';
  let loudPrev = storage.get('paLoudPrev', {}) || {};
  let loudEvents = storage.get('paLoudEvents', []) || [];
  let loudHashes = storage.get('paLoudHashes', []) || [];
  let loudEligible = storage.get('paEligible', {}) || {};
  let archives = storage.get('paArchives', []) || [];
  if (!Array.isArray(archives)) archives = [];
  else if (archives.some(a => !a.entry_hash)) {
    archives = migrateArchives(archives);
    storage.set('paArchives', archives);
  }
  let dpHandle = null;
  let liveSeed = null;
  if (typeof window !== 'undefined') {
    if (window.__PA_LIVE_RATING_SEED__) liveSeed = window.__PA_LIVE_RATING_SEED__;
    window.applyLiveRatingSeed = (indexed) => {
      liveSeed = indexed;
      recordArchive({ source: 'Local seed / dashboard', action: 'fetch', url: './data/live_rating_seed.json', content: JSON.stringify(indexed && indexed.byRatingArea ? indexed.byRatingArea : {}) });
      renderDashboard();
    };
    window.addEventListener('pa-live-seed-loaded', (e) => { liveSeed = e.detail; renderDashboard(); });
  }

  function areaOptions() {
    const sel = el('areaSel');
    sel.innerHTML = '';
    const all = document.createElement('option'); all.value = 'ALL'; all.textContent = 'All Areas (RA1–RA9)';
    sel.appendChild(all);
    for (const ra of Object.keys(RA_MEMBERSHIP)) {
      const o = document.createElement('option'); o.value = ra; o.textContent = `${ra} — ${RA_LABELS[ra]}`;
      sel.appendChild(o);
    }
    sel.value = selectedArea;
  }
  function countyOptions() {
    const sel = el('countySel');
    const prev = selectedCountyFips;
    sel.innerHTML = '';
    const all = document.createElement('option'); all.value = ''; all.textContent = 'All counties in area';
    sel.appendChild(all);
    for (const g of countiesForArea(selectedArea)) {
      const o = document.createElement('option'); o.value = g.county_fips; o.textContent = `${g.county_name} (${g.county_fips})`;
      sel.appendChild(o);
    }
    sel.value = [...sel.options].some(o => o.value === prev) ? prev : '';
    selectedCountyFips = sel.value;
  }

  function renderDashboard() {
    const k = kpisFor({ areaId: selectedArea, countyFips: selectedCountyFips || undefined });
    el('kpiCarriers').textContent = k.carriers;
    let benchmark = k.benchmark;
    let enrollment = k.enrollment;
    let liveBenchUsed = false;
    let liveEnrollUsed = false;
    if (liveSeed && liveSeed.byRatingArea) {
      const liveBenches = (k.areas || []).map(ra => liveSeed.byRatingArea[ra] && liveSeed.byRatingArea[ra].avg_silver_benchmark).filter(v => v !== null && v !== undefined && v !== '').map(Number).filter(Number.isFinite);
      if (liveBenches.length) { benchmark = Math.round(liveBenches.reduce((s, v) => s + v, 0) / liveBenches.length); liveBenchUsed = true; }
      const scopeCounties = selectedCountyFips ? GEOGRAPHY.filter(g => g.county_fips === selectedCountyFips) : countiesForArea(selectedArea);
      const liveEnroll = scopeCounties.reduce((s, g) => s + ((liveSeed.byFips && liveSeed.byFips[g.county_fips]) || []).reduce((a, r) => a + (Number(r.enrollment) || 0), 0), 0);
      if (liveEnroll > 0) { enrollment = liveEnroll; liveEnrollUsed = true; }
    }
    el('kpiBenchmark').textContent = benchmark !== null && benchmark !== undefined ? formatMoney(benchmark) : '—';
    el('kpiDelta').textContent = k.avgChangePct !== null ? (k.avgChangePct > 0 ? '+' : '') + k.avgChangePct + '%' : '—';
    el('kpiEnroll').textContent = formatCount(enrollment);
    const county = GEOGRAPHY.find(g => g.county_fips === selectedCountyFips);
    el('scopeLine').textContent =
      `scope = ${county ? `${county.county_name} County (${county.county_fips}) · ${county.rating_area_id}` : selectedArea === 'ALL' ? 'all rating areas' : `${selectedArea} ${RA_LABELS[selectedArea] || ''}`} · plan_year ${selectedYear} · ${k.counties} ${k.counties === 1 ? 'county' : 'counties'} · delta source: ${k.deltaSource} · benchmark: ${liveBenchUsed ? 'LIVE_INGESTED' : 'SAMPLE seed'} · enrollment: ${liveEnrollUsed ? 'LIVE_INGESTED' : 'SAMPLE seed'}`;
    // carrier matrix
    const wrap = el('carrierList');
    wrap.innerHTML = '';
    const areas = county ? [county.rating_area_id] : selectedArea === 'ALL' ? Object.keys(RA_MEMBERSHIP) : [selectedArea];
    let shown = 0;
    for (const ra of areas) {
      if (areas.length > 1) {
        const h = document.createElement('div'); h.className = 'group-title'; h.textContent = `${ra} — ${RA_LABELS[ra]}`;
        wrap.appendChild(h);
      }
      for (const f of planFactsForArea(ra)) {
        shown++;
        const row = document.createElement('div'); row.className = 'carrier-row';
        const txt = document.createElement('span'); txt.className = 'txt';
        const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = f.issuer_name;
        const sub = document.createElement('span'); sub.className = 'sub';
        sub.textContent = f.documented
          ? `DOCUMENTED PY2027 · requested ${f.documented.requested_pct}% → approved ${f.documented.approved_pct}% (Δ ${Math.round((f.documented.approved_pct - f.documented.requested_pct) * 10) / 10}%) · benchmark ${formatMoney(f.benchmark_silver_rate)} (sample)`
          : `benchmark Silver ${formatMoney(f.benchmark_silver_rate)} (sample) · avg change ${f.sample_change_pct}% (sample)`;
        const chips = document.createElement('span');
        for (const m of f.metal_tiers) {
          const c = document.createElement('span'); c.className = 'metal-chip'; c.textContent = m; chips.appendChild(c);
        }
        txt.append(nm, sub, chips);
        row.append(txt);
        if (f.documented) { row.setAttribute('data-documented', 'true'); row.appendChild(badge('DOCUMENTED', 'badge-doc')); }
        wrap.appendChild(row);
      }
    }
    el('carrierEmpty').hidden = shown > 0;
    // enrollment bars
    const ew = el('enrollList');
    ew.innerHTML = '';
    const scopeCounties = countiesForArea(county ? county.rating_area_id : selectedArea)
      .filter(g => !selectedCountyFips || g.county_fips === selectedCountyFips)
      .sort((a, b) => enrolleeFor(b) - enrolleeFor(a));
    const maxE = Math.max(1, ...scopeCounties.map(c => enrolleeFor(c)));
    const enrollLimit = showAllEnroll ? scopeCounties.length : 8;
    for (const g of scopeCounties.slice(0, enrollLimit)) {
      const row = document.createElement('div'); row.className = 'carrier-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = g.county_name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${g.county_fips} · ${g.rating_area_id} · ${formatCount(enrolleeFor(g))} enrollees (sample)`;
      const barWrap = document.createElement('span'); barWrap.className = 'enroll-wrap';
      const bar = document.createElement('div'); bar.className = 'enroll-bar';
      bar.setAttribute('data-bar-fill', '');
      row.setAttribute('data-county-fips', g.county_fips);
      bar.style.width = Math.max(3, Math.round((enrolleeFor(g) / maxE) * 100)) + '%';
      txt.append(nm, sub, barWrap);
      barWrap.appendChild(bar);
      row.appendChild(txt);
      ew.appendChild(row);
    }
    if (scopeCounties.length > enrollLimit) {
      const note = document.createElement('p'); note.className = 'ag-caption ag-muted';
      note.textContent = `+ ${scopeCounties.length - enrollLimit} more counties in scope — tap “Show all” below or see the Counties tab.`;
      ew.appendChild(note);
    }
  }

  function renderCounties() {
    const q = el('countySearch').value.trim().toLowerCase();
    const wrap = el('countyList');
    wrap.innerHTML = '';
    let lastGroup = '';
    let shown = 0;
    for (const g of GEOGRAPHY) {
      if (q && !(g.county_name + ' ' + g.county_fips + ' ' + g.rating_area_id).toLowerCase().includes(q)) continue;
      shown++;
      if (g.rating_area_id !== lastGroup) {
        lastGroup = g.rating_area_id;
        const h = document.createElement('div'); h.className = 'group-title';
        h.textContent = `${g.rating_area_id} — ${g.rating_area_label} (${countiesForArea(g.rating_area_id).length} counties)`;
        wrap.appendChild(h);
      }
      const row = document.createElement('div'); row.className = 'county-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = g.county_name;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${g.county_fips} · ${formatCount(enrolleeFor(g))} enrollees (sample)`;
      txt.append(nm, sub);
      row.append(txt, badge(g.rating_area_id));
      row.addEventListener('click', () => {
        selectedArea = g.rating_area_id;
        selectedCountyFips = g.county_fips;
        el('areaSel').value = selectedArea;
        countyOptions();
        el('countySel').value = selectedCountyFips;
        renderDashboard();
        showTab('dash');
      });
      wrap.appendChild(row);
    }
    el('countyEmpty').hidden = shown > 0;
  }

  function renderAudit() {
    const wrap = el('auditList');
    wrap.innerHTML = '';
    for (const ra of Object.keys(RA_MEMBERSHIP)) {
      const status = auditStatusForArea(ra);
      const cases = DOCUMENTED_CASES.filter(c => c.rating_area_id === ra);
      const row = document.createElement('div'); row.className = 'audit-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm';
      nm.textContent = `${ra} — ${RA_LABELS[ra]}`;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${countiesForArea(ra).length} counties · plan_year 2027 · ${cases.length ? cases.length + ' documented case(s)' : 'sample seed only · provenance pending primary pull'}`;
      txt.append(nm, sub);
      row.append(txt, badge(status, status === 'Flagged' ? 'badge-flag' : status === 'Verified' ? 'badge-ok' : 'badge-soft'));
      wrap.appendChild(row);
    }
    const fw = el('findingList');
    fw.innerHTML = '';
    const findings = detectDarkPatterns(DOCUMENTED_CASES);
    for (const f of findings) {
      const row = document.createElement('div'); row.className = 'finding-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = `${f.pattern} — ${f.issuer} (${f.rating_area})`;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = f.detail;
      txt.append(nm, sub);
      row.append(txt, badge('FLAGGED', 'badge-flag'));
      fw.appendChild(row);
    }
    el('findingEmpty').hidden = findings.length > 0;
    const ew = el('endpointList');
    ew.innerHTML = '';
    for (const e of ENDPOINTS) {
      const row = document.createElement('div'); row.className = 'endpoint-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name;
      const sub = document.createElement('span'); sub.className = 'sub'; sub.textContent = e.note + ' · ' + e.url;
      txt.append(nm, sub);
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy URL';
      copy.addEventListener('click', () => copyText(e.url, 'Endpoint URL copied'));
      row.append(txt, copy);
      ew.appendChild(row);
    }
  }

  function saveLoud() {
    storage.set('paLoudPrev', loudPrev);
    storage.set('paLoudEvents', loudEvents.slice(0, 100));
    storage.set('paLoudHashes', loudHashes.slice(0, 500));
    storage.set('paEligible', loudEligible);
  }
  function recordLoudHits(hits) {
    const now = new Date().toISOString();
    for (const h of hits) {
      const key = [h.trap_category, h.signal_code, h.insurer_name, h.service_date, h.medical_code, h.carc_code || ''].join('|');
      const prev = loudPrev[key] || {
        trap_category: h.trap_category, signal_code: h.signal_code, insurer_name: h.insurer_name,
        service_date: h.service_date, medical_code: h.medical_code, carc_code: h.carc_code || '',
        hit_count: 0, redos_hit_count: 0, carc_hit_count: 0, first_seen: now, last_seen: now, last_detail: '',
      };
      prev.hit_count += 1;
      if (h.redos_flag) prev.redos_hit_count += 1;
      if (h.carc_code) prev.carc_hit_count += 1;
      prev.last_seen = now;
      prev.last_detail = h.message;
      loudPrev[key] = prev;
      loudEvents.unshift({ ts: now, hit: h });
    }
    if (loudEvents.length > 100) loudEvents = loudEvents.slice(0, 100);
    saveLoud();
  }
  function recordArchive(fields) {
    const before = archives[0] || null;
    archives = appendArchive(archives, fields);
    storage.set('paArchives', archives);
    renderArchives();
    return archives[0] && archives[0] !== before ? archives[0] : null;
  }
  function renderArchives() {
    const q = el('archSearch') ? el('archSearch').value : '';
    const found = filterArchives(archives, q);
    el('archCount').textContent = archives.length;
    el('archSources').textContent = new Set(archives.map(a => a.source)).size;
    el('archLast').textContent = archives.length ? String(archives[0].ts).slice(5, 16).replace('T', ' ') : '—';
    const wrap = el('archList');
    if (!wrap) return;
    wrap.innerHTML = '';
    for (const a of found.slice(0, 60)) {
      const row = document.createElement('div'); row.className = 'carrier-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm';
      nm.textContent = `${a.source} · ${a.action}`;
      const sub = document.createElement('span'); sub.className = 'sub';
      sub.textContent = `${String(a.ts).slice(0, 19).replace('T', ' ')} · ${a.actor || 'local-user'} · ${a.url || '(no url)'}${a.note ? ' · ' + a.note : ''}`;
      const hashEl = document.createElement('span'); hashEl.className = 'sub arch-hash';
      hashEl.textContent = `sha256 ${a.sha256}${a.has_content_hash ? ' · content ' + a.size + ' B (hashed, not stored)' : ' · header hash'}${a.entry_hash ? ' · chain ' + a.entry_hash.slice(0, 12) + '…' : ''}`;
      txt.append(nm, sub, hashEl);
      row.append(txt);
      wrap.appendChild(row);
    }
    el('archEmpty').hidden = found.length > 0;
  }
  function renderLoud(recentHits) {
    const banners = el('loudBanners');
    if (banners) {
      banners.innerHTML = '';
      for (const h of recentHits || []) {
        const d = document.createElement('div'); d.className = 'loud-banner'; d.textContent = loudBanner(h);
        banners.appendChild(d);
      }
    }
    const latest = el('loudLatest');
    if (latest) {
      if (recentHits && recentHits.length) { latest.hidden = false; latest.textContent = '⚠ ' + loudBanner(recentHits[0]) + ' ⚠'; }
      else latest.hidden = true;
    }
    const wrap = el('prevList');
    if (!wrap) return;
    wrap.innerHTML = '';
    const rows = Object.values(loudPrev).sort((a, b) => b.hit_count - a.hit_count || String(a.insurer_name).localeCompare(String(b.insurer_name)));
    const pub = applyPublicSuppression(rows, loudEligible);
    for (const r of rows) {
      const row = document.createElement('div'); row.className = 'prev-row';
      const txt = document.createElement('span'); txt.className = 'txt';
      const nm = document.createElement('span'); nm.className = 'nm';
      nm.textContent = `${r.trap_category} · ${r.signal_code}`;
      const sub = document.createElement('span'); sub.className = 'sub';
      const nElig = Math.trunc(Number(loudEligible[cellKeyOf(r.insurer_name, r.service_date, r.medical_code)]) || 0);
      const rateTxt = pub.suppressedKeys.has(cellKeyOf(r.insurer_name, r.service_date, r.medical_code))
        ? (nElig < 11 ? ` · suppressed (n=${nElig}<11)` : ' · suppressed (complementary)')
        : ` · rate ${Math.round((r.hit_count / Math.max(1, nElig)) * 1000) / 10}% (${r.hit_count}/${nElig})`;
      sub.textContent = `${r.insurer_name} · ${r.service_date} · ${r.medical_code}${r.carc_code ? ' · ' + r.carc_code : ''} · hits ${r.hit_count} (ReDoS ${r.redos_hit_count}, CARC ${r.carc_hit_count})${rateTxt} · last: ${r.last_detail}`;
      txt.append(nm, sub);
      row.append(txt, badge('×' + r.hit_count, 'badge-flag'));
      wrap.appendChild(row);
    }
    el('prevEmpty').hidden = rows.length > 0;
    try {
      if (typeof window !== 'undefined') {
        window.__DARK_PATTERN_PREVALENCE__ = { rows: pub.visible };
      }
      if (dpHandle && typeof dpHandle.updatePayload === 'function') {
        dpHandle.updatePayload({ rows: pub.visible });
      }
    } catch (e) { /* prevalence view is progressive enhancement over the ledger */ }
  }
  function loudNum(id) {
    const v = Number(String(el(id).value || '').replace(/[$,%]/g, '').trim());
    return Number.isFinite(v) ? v : 0;
  }
  el('ldRunBtn').addEventListener('click', () => {
    const rec = {
      claim_id: el('ldClaimId').value.trim() || 'CLM-DEMO-' + Date.now().toString(36),
      insurer_name: el('ldInsurer').value.trim() || '(no insurer)',
      service_date: el('ldDate').value || new Date().toISOString().slice(0, 10),
      medical_code: el('ldCode').value.trim().toUpperCase() || 'UNSPECIFIED',
      billed_amount: loudNum('ldBilled'), allowed_amount: loudNum('ldAllowed'), paid_amount: loudNum('ldPaid'),
      carc_code: el('ldCarc').value.trim().toUpperCase(),
      denial_reason: el('ldReason').value,
      raw_narrative: el('ldNarrative').value,
      rules_version: 'PY2027-v1',
    };
    const peers = el('ldPeers').value.split(',').map(x => Number(String(x).replace(/[$,%]/g, '').trim())).filter(Number.isFinite);
    const seen = new Set(loudHashes);
    const { hits, hash } = auditClaimJs(rec, peers.length ? peers : null, seen);
    if (!loudHashes.includes(hash)) {
      loudHashes.unshift(hash);
      if (/^\d{4}-\d{2}-\d{2}$/.test(rec.service_date)) {
        const ck = cellKeyOf(rec.insurer_name, rec.service_date, rec.medical_code);
        loudEligible[ck] = (loudEligible[ck] || 0) + 1;
      }
    }
    recordLoudHits(hits);
    renderLoud(hits);
    el('ldMsg').textContent = hits.length
      ? `⚠ ${hits.length} trap hit(s) logged loudly — see banners + prevalence below.`
      : 'No traps detected — claim passed all loud checks (simulation).';
    el('ldMsg').classList.toggle('ok', hits.length === 0);
    if (hits.length) AG?.device?.haptic?.('error'); else AG?.device?.haptic?.('success');
  });
  el('ldSampleBtn').addEventListener('click', () => {
    el('ldInsurer').value = 'Keystone Shield Health';
    el('ldClaimId').value = 'CLM-001';
    el('ldDate').value = '2026-04-15';
    el('ldCode').value = '99214';
    el('ldBilled').value = '250.00'; el('ldAllowed').value = '180.00'; el('ldPaid').value = '0.00';
    el('ldCarc').value = 'CARC-50'; el('ldReason').value = 'OTHER';
    el('ldPeers').value = '150,160,155,158,162';
    el('ldNarrative').value = '';
    el('ldMsg').textContent = 'Bad-claim sample loaded — tap Run loud audit (run it twice to see the replay trap fire).';
  });
  function downloadJson(filename, obj) {
    const text = JSON.stringify(obj, null, 2) + '\n';
    recordArchive({ source: 'Local seed / dashboard', action: 'download', url: filename, content: text });
    try {
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      el('ldMsg').textContent = 'Downloaded ' + filename + ' to your device.';
      el('ldMsg').classList.add('ok');
      AG?.device?.haptic?.('success');
    } catch (e) {
      copyText(text, filename + ' copied (download unavailable here)');
    }
  }
  el('ldDlPrevBtn').addEventListener('click', () => {
    const rows = Object.values(loudPrev);
    downloadJson('dark_pattern_prevalence.json', {
      exported_at: new Date().toISOString(),
      data_mode: liveSeed ? 'LIVE_INGESTED' : 'SAMPLE',
      totals: {
        total_hits: rows.reduce((s, r) => s + r.hit_count, 0),
        total_redos_hits: rows.reduce((s, r) => s + r.redos_hit_count, 0),
        total_carc_hits: rows.reduce((s, r) => s + r.carc_hit_count, 0),
      },
      eligible_by_cell: loudEligible,
      by_insurer_date_code: rows,
    });
  });
  el('ldDlEventsBtn').addEventListener('click', () => {
    downloadJson('dark_pattern_events.json', {
      exported_at: new Date().toISOString(),
      events: loudEvents,
    });
  });
  el('archRecordBtn').addEventListener('click', () => {
    const url = el('archUrl').value.trim();
    const content = el('archContent').value;
    const msg = el('archMsg');
    if (!url && !content) { msg.textContent = 'Enter a URL/path or paste content to hash first.'; msg.classList.remove('ok'); return; }
    const entry = recordArchive({
      source: el('archSourceSel').value, action: el('archActionSel').value,
      url, note: el('archNote').value, content: content || undefined,
      actor: el('archActor').value.trim() || undefined,
      hmacSecret: el('archHmacSecret').value || undefined,
    });
    el('archHmacSecret').value = '';
    el('archUrl').value = ''; el('archNote').value = ''; el('archContent').value = '';
    msg.textContent = `Archived ${entry.ts.slice(0, 19).replace('T', ' ')} · sha256 ${entry.sha256.slice(0, 16)}…`;
    msg.classList.add('ok');
    AG?.device?.haptic?.('success');
  });
  el('archExportBtn').addEventListener('click', () => {
    downloadJson('pa_source_archives.json', { exported_at: new Date().toISOString(), chain_tip: archives[0] ? archives[0].entry_hash : GENESIS_HASH, count: archives.length, archives });
  });
  el('archClearBtn').addEventListener('click', async () => {
    if (!archives.length) return;
    const okClear = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Clear source archives?', message: archives.length + ' archived event(s) will be removed.', ok: 'Clear', destructive: true })
      : confirm('Clear source archives?');
    if (!okClear) return;
    archives = [];
    storage.set('paArchives', archives);
    renderArchives();
    el('archMsg').textContent = 'Archives cleared.';
    toast('Archives cleared');
  });
  el('archSearch').addEventListener('input', renderArchives);
  el('ldClearBtn').addEventListener('click', async () => {
    const okClear = AG?.ui?.confirm
      ? await AG.ui.confirm({ title: 'Clear the loud ledger?', message: 'Prevalence rows, events and replay hashes will be removed.', ok: 'Clear', destructive: true })
      : confirm('Clear the loud ledger?');
    if (!okClear) return;
    loudPrev = {}; loudEvents = []; loudHashes = [];
    saveLoud(); renderLoud([]);
    el('ldMsg').textContent = 'Ledger cleared.';
    toast('Ledger cleared');
  });

  el('enrollToggleBtn').addEventListener('click', () => {
    showAllEnroll = !showAllEnroll;
    el('enrollToggleBtn').textContent = showAllEnroll ? 'Show fewer counties' : 'Show all counties in scope';
    renderDashboard();
  });
  el('areaSel').addEventListener('change', (e) => {
    selectedArea = e.target.value;
    countyOptions();
    renderDashboard();
  });
  el('countySel').addEventListener('change', (e) => {
    selectedCountyFips = e.target.value;
    if (selectedCountyFips) {
      const g = GEOGRAPHY.find(x => x.county_fips === selectedCountyFips);
      if (g && g.rating_area_id !== selectedArea) {
        selectedArea = g.rating_area_id;
        el('areaSel').value = selectedArea;
        countyOptions();
        el('countySel').value = selectedCountyFips;
      }
    }
    renderDashboard();
  });
  el('yearSel').addEventListener('change', (e) => { selectedYear = e.target.value; renderDashboard(); });
  el('countySearch').addEventListener('input', renderCounties);
  el('lookupBtn').addEventListener('click', () => {
    const r = validateCountyLookup(el('lookupInput').value);
    el('lookupOut').textContent = r.ok
      ? `✓ matched\ncounty = ${r.county.county_name} County\ncounty_fips = ${r.county.county_fips}\nrating_area_id = ${r.county.rating_area_id} (${r.county.rating_area_label})\nvia = ${r.kind}`
      : `⚠ ${r.warning}` + (r.candidates && r.candidates.length ? `\ncandidates = ${r.candidates.slice(0, 5).map(g => `${g.county_name} ${g.county_fips}`).join(', ')}` : '');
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
      if (currentTab !== 'dash') { showTab('dash'); return true; }
      return false;
    });
  }

  globalThis.__paRatingDashboard = {
    GEOGRAPHY, RA_MEMBERSHIP, DOCUMENTED_CASES, buildGeography,
    enrolleeFor, benchmarkFor, documentedFor, planFactsForArea,
    detectDarkPatterns, auditStatusForArea, countiesForArea, kpisFor,
    validateCountyLookup, formatCount, formatMoney,
    state: () => ({ counties: GEOGRAPHY.length, area: selectedArea, county: selectedCountyFips || '(area scope)', findings: detectDarkPatterns(DOCUMENTED_CASES).length, live: !!liveSeed, loudRows: Object.keys(loudPrev).length, loudEvents: loudEvents.length, eligibleCells: Object.keys(loudEligible).length, archives: archives.length }),
    anonText, anonUrl, makeArchiveEntry, filterArchives, appendArchive: (list, f) => appendArchive(list, f), verifyArchiveChain, migrateArchives, hmacSha256Hex, storedArchives: () => archives,
    auditClaimJs, loudBanner, canonicalRecordHash, madConsensus, safeLinearScan, isVagueReason, cellKeyOf, applyPublicSuppression,
  };

  areaOptions();
  countyOptions();
  renderDashboard();
  renderCounties();
  try {
    const dpHost = document.getElementById('dark-pattern-prevalence-root');
    if (dpHost) {
      dpHandle = mountDarkPatternPrevalenceUI(dpHost, {
        rows: Object.values(loudPrev).sort((a, b) => b.hit_count - a.hit_count),
      });
    }
  } catch (e) { dpHandle = null; }
  renderAudit();
  renderLoud([]);
  renderArchives();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
