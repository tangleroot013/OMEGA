import { auditClaimJs, applyPublicSuppression, cellKeyOf, canonicalRecordHash } from '../app.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}
const rnd = mulberry(42);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const insurers = ['Keystone Shield Health', '', 'X'.repeat(300), 'Ünïcödé', 'A|B'];
const codes = ['99214', '', 'Z'.repeat(500), '27447'];
const reasons = ['', 'OTHER', 'N/A', 'x'.repeat(9000), 'Medical necessity documentation missing', 'SEE NOTES'];
const carcs = ['', 'CARC-50', 'OA-23', 'garbage!!', 'C'.repeat(100)];
const dates = ['2026-04-15', '2026-13-40', 'not-a-date', '2024-01-01', ''];
const knownCats = new Set(['REPLAY_DUP','OUTLIER_FLOOD','ZERO_PAYMENT','CARC_MASKING','REDOS','TEMPORAL_MISMATCH']);
const seen = new Set();
let totalHits = 0;
for (let i = 0; i < 500; i++) {
  const rec = {
    claim_id: pick(['CHAOS-' + i, 'CLM-001', '', 'dup']),
    insurer_name: pick(insurers),
    service_date: pick(dates),
    medical_code: pick(codes),
    billed_amount: pick([0, 100, 999999.99, -5, NaN, undefined]),
    allowed_amount: pick([0, 80, 100, NaN]),
    paid_amount: pick([0, 50, 999, null]),
    denial_reason: pick(reasons),
    carc_code: pick(carcs),
    raw_narrative: pick(['', '('.repeat(20000), 'EXPIRED claim', 'y'.repeat(5000)]),
    rules_version: 'PY2027-v1',
  };
  const { hits, hash } = auditClaimJs(rec, [150, 160, 155, 158, 162], seen);
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('bad hash at ' + i);
  for (const h of hits) {
    if (!knownCats.has(h.trap_category)) throw new Error('unknown category ' + h.trap_category);
    if (!h.signal_code) throw new Error('empty signal');
  }
  totalHits += hits.length;
}
if (!(totalHits > 0)) throw new Error('fuzz produced zero hits (suspicious)');

// Suppression invariants on random ledgers
for (let trial = 0; trial < 200; trial++) {
  const rows = [];
  const elig = {};
  const insurers2 = ['A', 'B'];
  const codes2 = ['11111', '22222', '33333'];
  for (const ins of insurers2) for (const cd of codes2) {
    const date = '2026-0' + (1 + Math.floor(rnd() * 9)) + '-15';
    const n = Math.floor(rnd() * 40);
    elig[cellKeyOf(ins, date, cd)] = n;
    rows.push({ insurer_name: ins, service_date: date, medical_code: cd, trap_category: 'ZERO_PAYMENT', signal_code: 'X', hit_count: Math.floor(rnd() * 20), redos_hit_count: 0, carc_hit_count: 0 });
  }
  const pub = applyPublicSuppression(rows, elig);
  for (const v of pub.visible) {
    const n = elig[cellKeyOf(v.insurer_name, v.service_date, v.medical_code)] || 0;
    if (n < 11) throw new Error('visible row below suppression threshold n=' + n);
    if (v.eligible_claims !== n) throw new Error('eligible mismatch');
  }
  // totals must reflect visible only (no subtraction leak)
  const visHits = pub.visible.reduce((s, r) => s + r.hit_count, 0);
  if (visHits > rows.reduce((s, r) => s + r.hit_count, 0)) throw new Error('visible hits exceed total');
}
console.log('CHAOS JS PASS: 500 fuzz audits, hits=' + totalHits + ', suppression invariants hold (200 trials)');
