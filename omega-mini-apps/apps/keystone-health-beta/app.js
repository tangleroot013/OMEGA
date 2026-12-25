// Keystone Health Beta — offline forensic audit mini app (v2.0.0).
// HMAC pseudonymization with a SESSION-ONLY secret (never persisted),
// PA SOL / FDCPA-FCEUA / NSA / 501(r) / MPFS / $400-GFE checks,
// auto-templated dispute notices A-1/A-2/B/C/D, hash-chained manifest log.
// Mirrors ~/Keystone_Health Android-local logic (GfeThreshold, IngestionChecks,
// MainActivity.buildDisputePacketJson envelope + disclaimer). No permissions, no network.
const AG = globalThis.AntiGem || null;
const memStore = {};
const storage = AG?.storage || {
  get: (k, fb) => (k in memStore ? memStore[k] : fb),
  set: (k, v) => { memStore[k] = v; },
  remove: (k) => { delete memStore[k]; },
};

export const DISCLAIMER = 'Informational only. Not legal advice. Verify dates, amounts, and eligibility before sending any dispute.';
export const PPDR_THRESHOLD_CENTS = 40000;
export const GENESIS_HASH = '0'.repeat(64);
export const SHA256_RE = /^[a-fA-F0-9]{64}$/;
const VAGUE_TOKENS = new Set(['', 'N/A', 'NA', 'NONE', 'NULL', 'OTHER', 'OTHERS', 'MISC', 'MISCELLANEOUS', 'UNKNOWN', 'PENDING', 'TBD']);
const DAY_MS = 86400000;

// --------------------------------------------------------------- UTF-8 + SHA-256 (pure JS, sync)
export function utf8Bytes(str) {
  const s = String(str ?? '');
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s);
  const enc = unescape(encodeURIComponent(s));
  const out = new Uint8Array(enc.length);
  for (let i = 0; i < enc.length; i++) out[i] = enc.charCodeAt(i);
  return out;
}
const SHA_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
export function sha256Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : utf8Bytes(input);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const totalBitsHi = Math.floor((bytes.length * 8) / 4294967296);
  const totalBitsLo = (bytes.length * 8) >>> 0;
  const paddedLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const msg = new Uint8Array(paddedLen);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const dv = new DataView(msg.buffer);
  dv.setUint32(paddedLen - 8, totalBitsHi);
  dv.setUint32(paddedLen - 4, totalBitsLo);
  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = (rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const t1 = (h + S1 + ch + SHA_K[i] + w[i]) >>> 0;
      const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, i) => odv.setUint32(i * 4, v));
  return out;
}
export function bytesToHex(bytes) {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return s;
}
export function sha256Hex(input) {
  return bytesToHex(sha256Bytes(input instanceof Uint8Array ? input : utf8Bytes(input)));
}
export function hmacSha256Hex(secret, message) {
  let key = utf8Bytes(secret ?? '');
  if (key.length > 64) key = sha256Bytes(key);
  const block = new Uint8Array(64);
  block.set(key);
  const msgBytes = utf8Bytes(message ?? '');
  const inner = new Uint8Array(64 + msgBytes.length);
  const outerPad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) { inner[i] = block[i] ^ 0x36; outerPad[i] = block[i] ^ 0x5c; }
  inner.set(msgBytes, 64);
  const innerHash = sha256Bytes(inner);
  const outer = new Uint8Array(64 + 32);
  outer.set(outerPad); outer.set(innerHash, 64);
  return bytesToHex(sha256Bytes(outer));
}
export function secretByteLength(secret) { return utf8Bytes(secret ?? '').length; }
export function pseudonymFor(field, rawValue, secret) {
  const raw = String(rawValue ?? '').trim();
  if (!raw) return '';
  const FIELD = String(field || 'ID').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (secretByteLength(secret) < 16) return `PSEUDO_${FIELD}_UNSET`;
  const mac = hmacSha256Hex(secret, `${FIELD}:${raw}`);
  return `PSEUDO_${FIELD}_${mac.slice(0, 16).toUpperCase()}`;
}

// ------------------------------------------------------------------ scrubbing
export function scrubText(text) {
  let out = String(text ?? '');
  out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED-SSN]');
  out = out.replace(/\b(?:\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4}\b/g, '[REDACTED-PHONE]');
  out = out.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[REDACTED-EMAIL]');
  out = out.replace(/\b(?:DOB|D\.O\.B\.?|date of birth)\s*[:#]?\s*\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b/gi, '[REDACTED-DOB]');
  out = out.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, '[REDACTED-DATE]');
  return out;
}

// ------------------------------------------------------------ money (cents, mirrors packet builder)
export function parseCents(str) {
  if (str === null || str === undefined) return null;
  const s = String(str).trim().replace(/[$,]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const [intPart, fracPart = ''] = body.split('.');
  let cents = BigInt(intPart) * 100n + BigInt((fracPart + '00').slice(0, 2));
  if (fracPart[2] && fracPart[2] >= '5') cents += 1n;
  const n = Number(cents);
  return neg ? -n : n;
}
export function formatCents(c) {
  if (c === null || c === undefined || Number.isNaN(c)) return '';
  const sign = c < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(c));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
export function evaluateGfe(gfeStr, billedStr) {
  const g = parseCents(gfeStr), b = parseCents(billedStr);
  if (g === null || b === null) return { ok: false, error: 'Enter both amounts as numbers, e.g. 1200 or 1200.50.' };
  if (g < 0 || b < 0) return { ok: false, error: 'Amounts must be non-negative.' };
  const variance = b - g;
  const status = variance >= PPDR_THRESHOLD_CENTS ? 'PPDR_ELIGIBLE_OVER_400'
    : variance > 0 ? 'VARIANCE_UNDER_400_THRESHOLD' : 'AT_OR_BELOW_GFE';
  return { ok: true, gfeCents: g, billedCents: b, varianceCents: variance, gfe: formatCents(g), billed: formatCents(b), variance: formatCents(variance), status };
}
export function isVagueDenialReason(reason) {
  if (reason === null || reason === undefined) return true;
  const cleaned = String(reason).trim().toUpperCase().replace(/\s+/g, ' ');
  if (VAGUE_TOKENS.has(cleaned) || cleaned.length < 8) return true;
  const tokens = cleaned.match(/[A-Z0-9]+(?:\/[A-Z0-9]+)*/g) || [];
  return tokens.length > 0 && tokens.every(t => VAGUE_TOKENS.has(t));
}
export function hasZeroPaymentAnomaly(allowedCents, paidCents, denialCode) {
  return (allowedCents || 0) > 0 && (paidCents || 0) === 0 && !String(denialCode ?? '').trim();
}

// ------------------------------------------------------------------------- dates (UTC, ISO)
export function parseISODate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}
export function dateToISO(dt) {
  const p = (n) => String(n).padStart(2, '0');
  return `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`;
}
function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
export function addYearsISO(iso, years) {
  const dt = parseISODate(iso);
  if (!dt) return null;
  const y = dt.getUTCFullYear() + Math.trunc(Number(years) || 0);
  const mo = dt.getUTCMonth() + 1;
  let d = dt.getUTCDate();
  if (mo === 2 && d === 29 && !isLeap(y)) d = 28; // Feb 29 clamp
  return dateToISO(new Date(Date.UTC(y, mo - 1, d)));
}
export function addDaysISO(iso, days) {
  const dt = parseISODate(iso);
  if (!dt) return null;
  return dateToISO(new Date(dt.getTime() + Math.trunc(Number(days) || 0) * DAY_MS));
}
export function daysBetweenISO(aIso, bIso) {
  const a = parseISODate(aIso), b = parseISODate(bIso);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / DAY_MS);
}
export function solStatus(breachIso, solYears, todayIso) {
  const expiration = addYearsISO(breachIso, solYears);
  if (!expiration) return { breachDate: String(breachIso || ''), solYears: Math.trunc(Number(solYears) || 0), expiration: '', daysRemaining: null, status: 'UNKNOWN' };
  const daysRemaining = daysBetweenISO(todayIso, expiration);
  const status = daysRemaining <= 0 ? 'TIME_BARRED' : daysRemaining <= 90 ? 'EXPIRING_SOON' : 'ACTIVE';
  return { breachDate: String(breachIso), solYears: Math.trunc(Number(solYears) || 0), expiration, daysRemaining, status };
}
export function mpfsBand(billedCents, mpfsCents) {
  if (mpfsCents === null || mpfsCents === undefined || mpfsCents <= 0 || billedCents === null || billedCents === undefined) return null;
  const pct = ((billedCents - mpfsCents) / mpfsCents) * 100;
  const band = pct < 15 ? 'PASS' : pct <= 40 ? 'POTENTIAL_AUDIT' : 'CRITICAL_OVERCHARGE';
  return { billedCents, mpfsCents, varianceCents: billedCents - mpfsCents, pct: Math.round(pct * 100) / 100, band };
}

// --------------------------------------------------------------- canonical JSON + hash chain
export function canonicalJson(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
}
export function computeEntryHash(entryWithoutHash) { return sha256Hex(canonicalJson(entryWithoutHash)); }
export function appendToChain(chain, partial) {
  const prev = Array.isArray(chain) && chain.length ? chain[chain.length - 1] : null;
  const entry = {
    seq: (Array.isArray(chain) ? chain.length : 0) + 1,
    ts: partial.ts,
    kind: partial.kind || 'audit_saved',
    claim_pseudo: partial.claim_pseudo || '',
    finding_count: partial.finding_count ?? 0,
    rule_ids: partial.rule_ids || [],
    prev_hash: prev ? prev.hash : GENESIS_HASH,
  };
  entry.hash = computeEntryHash(entry);
  return [...(Array.isArray(chain) ? chain : []), entry];
}
export function verifyChain(chain) {
  const issues = [];
  if (!Array.isArray(chain)) return { ok: false, count: 0, issues: ['chain is not an array'] };
  let prevHash = GENESIS_HASH;
  chain.forEach((e, i) => {
    if (e.seq !== i + 1) issues.push(`entry ${i + 1}: seq ${e.seq} != ${i + 1}`);
    if (e.prev_hash !== prevHash) issues.push(`entry ${i + 1}: prev_hash link broken`);
    const { hash, ...rest } = e;
    if (computeEntryHash(rest) !== hash) issues.push(`entry ${i + 1}: hash mismatch (tampered?)`);
    prevHash = e.hash;
  });
  return { ok: issues.length === 0, count: chain.length, issues };
}

// ------------------------------------------------------------------- templates
function money(cents) { return '$' + formatCents(cents); }
export function selectTemplateIds(inp, sol, gfe) {
  const ids = [];
  if (inp.creditorType === 'collector') ids.push('A-1', 'A-2');
  if (sol && sol.status === 'TIME_BARRED') ids.push('B');
  if (inp.emergencyOon || (gfe && gfe.ok && gfe.status === 'PPDR_ELIGIBLE_OVER_400')) ids.push('C');
  if (inp.nonprofitHospital) ids.push('D');
  return [...new Set(ids)];
}
export function buildTemplates(record) {
  const p = record.pseudonyms || {};
  const e = record.echo || {};
  const member = p.member || 'PSEUDO_MEMBER_UNSPECIFIED';
  const claim = p.claim || 'PSEUDO_CLAIM_UNSPECIFIED';
  const provider = p.provider || 'PSEUDO_PROVIDER_UNSPECIFIED';
  const amtLine = `Amounts on file: billed ${e.billed || '—'}, allowed ${e.allowed || '—'}, paid ${e.paid || '—'}${e.gfe ? `, Good Faith Estimate ${e.gfe}` : ''}${e.mpfs ? `, MPFS allowable ${e.mpfs}` : ''}.`;
  const footer = `\n\n—\n${DISCLAIMER}\n(Pseudonyms only in this copy: ${member} / ${claim} / ${provider}.)`;
  const all = {
    'A-1': {
      title: 'A-1 — FDCPA validation request (15 U.S.C. § 1692g)',
      citation: '15 U.S.C. § 1692g',
      text: `VALIDATION REQUEST — FDCPA\nMember (pseudonym): ${member}\nAccount/claim (pseudonym): ${claim}\nDate of this notice: ${String(record.generated_at || '').slice(0, 10)}\n\nI dispute this debt and request validation under 15 U.S.C. § 1692g. Please provide, within the 30-day validation period: the name/address of the original creditor, an itemization of the amount claimed, and documentation showing you are entitled to collect. Please cease collection activity until validation is provided.\n${amtLine} Breach/default date on file: ${e.breachDate || '—'}; SOL expiration (computed): ${record.sol?.expiration || '—'} (${record.sol?.status || '—'}).${footer}`,
    },
    'A-2': {
      title: 'A-2 — FCEUA validation request, Pennsylvania (73 P.S. § 2270.4)',
      citation: '73 P.S. § 2270.4',
      text: `VALIDATION REQUEST — PENNSYLVANIA FCEUA\nMember (pseudonym): ${member}\nAccount/claim (pseudonym): ${claim}\nDate of this notice: ${String(record.generated_at || '').slice(0, 10)}\n\nUnder the Pennsylvania Fair Credit Extension Uniform Act, 73 P.S. § 2270.4, I request validation of this alleged debt: original creditor identification, itemized balance, and authority to collect in Pennsylvania. Please pause collection pending validation.\n${amtLine} Breach/default date on file: ${e.breachDate || '—'}; SOL expiration (computed): ${record.sol?.expiration || '—'} (${record.sol?.status || '—'}).${footer}`,
    },
    'B': {
      title: 'B — Time-barred debt: cease collection (42 Pa.C.S. § 5525)',
      citation: '42 Pa.C.S. § 5525 (PA 4-year SOL, consumer debt)',
      text: `TIME-BARRED DEBT — CEASE COLLECTION\nMember (pseudonym): ${member}\nAccount/claim (pseudonym): ${claim}\nDate of this notice: ${String(record.generated_at || '').slice(0, 10)}\n\nBreach/default date on file: ${e.breachDate || '—'}. Pennsylvania's general 4-year limitations period for consumer debt, 42 Pa.C.S. § 5525, expired on ${record.sol?.expiration || '—'} (computed status: ${record.sol?.status || '—'}). I do not agree to pay, and I do not revive, this time-barred debt by this notice. Please cease collection and correct any credit reporting that implies it is currently enforceable.\n${amtLine}${footer}`,
    },
    'C': {
      title: 'C — No Surprises Act / QPA & Good Faith Estimate dispute',
      citation: 'No Surprises Act; 45 CFR 149.620 ($400 PPDR threshold)',
      text: `SURPRISE-BILLING / ESTIMATE DISPUTE\nMember (pseudonym): ${member}\nClaim (pseudonym): ${claim}\nProvider (pseudonym): ${provider}\nDate of this notice: ${String(record.generated_at || '').slice(0, 10)}\n\nFor emergency/out-of-network services, patient cost-sharing should reflect in-network protections under the No Surprises Act, with amounts based on the qualifying payment amount (QPA) where applicable. Please reprocess under those protections and provide the QPA calculation.\n${e.gfe ? `Good Faith Estimate ${e.gfe} vs billed ${e.billed || '—'}${record.gfe?.variance ? ` (variance ${record.gfe.variance}; status ${record.gfe.status})` : ''}. If variance is at or over $400.00, I preserve Patient-Provider Dispute Resolution rights under 45 CFR 149.620.\n` : ''}${amtLine}${footer}`,
    },
    'D': {
      title: 'D — 501(r) Financial Assistance screening & ECA hold',
      citation: 'IRS 501(r): 120-day ECA moratorium; 240-day FAP window',
      text: `FINANCIAL ASSISTANCE REQUEST — IRC § 501(r)\nMember (pseudonym): ${member}\nAccount/claim (pseudonym): ${claim}\nProvider (pseudonym): ${provider}\nDate of this notice: ${String(record.generated_at || '').slice(0, 10)}\n\nPlease screen me for financial assistance under your Financial Assistance Policy and hold all extraordinary collection actions (ECAs). First statement on file: ${e.firstStatementDate || '—'}; 120-day ECA moratorium ends ${record.nsa501?.ecaMoratoriumEnd || '—'}; 240-day FAP window ends ${record.nsa501?.fapWindowEnd || '—'}${e.fapAppliedDate ? `; application date on file: ${e.fapAppliedDate}` : ''}.\n${amtLine}${footer}`,
    },
  };
  return (record.templates || []).map(id => ({ id, ...all[id] })).filter(t => t.text);
}

// ------------------------------------------------------------------- audit engine
export function auditClaim(input, secret, nowIso) {
  const inp = {
    creditorType: String(input?.creditorType || 'original'),
    debtType: String(input?.debtType || 'medical_bill'),
    breachDate: String(input?.breachDate || '').trim(),
    solYears: Math.trunc(Number(input?.solYears) || 4),
    firstStatementDate: String(input?.firstStatementDate || '').trim(),
    serviceDate: String(input?.serviceDate || '').trim(),
    emergencyOon: !!input?.emergencyOon,
    nonprofitHospital: !!input?.nonprofitHospital,
    fapAppliedDate: String(input?.fapAppliedDate || '').trim(),
    denialCode: String(input?.denialCode || '').trim(),
  };
  const now = String(nowIso || new Date().toISOString());
  const today = now.slice(0, 10);
  const secretLen = secretByteLength(secret);
  const canHash = secretLen >= 16;
  const pseudonyms = {
    member: pseudonymFor('MEMBER', input?.memberId, secret),
    claim: pseudonymFor('CLAIM', input?.claimRef, secret),
    provider: pseudonymFor('PROVIDER', input?.providerId, secret),
  };
  const notesRaw = String(input?.notes || '');
  const notes = scrubText(notesRaw);
  const denialReasonRaw = String(input?.denialReason || '');
  const denialReason = scrubText(denialReasonRaw);

  const sol = solStatus(inp.breachDate, inp.solYears, today);
  const gfe = evaluateGfe(input?.gfe, input?.billed);
  const allowedCents = parseCents(input?.allowed);
  const paidCents = parseCents(input?.paid);
  const mpfsCents = parseCents(input?.mpfs);
  const billedCents = parseCents(input?.billed);
  const mpfs = billedCents !== null && mpfsCents !== null ? mpfsBand(billedCents, mpfsCents) : null;
  const vague = isVagueDenialReason(denialReasonRaw);
  const zero = hasZeroPaymentAnomaly(allowedCents ?? 0, paidCents ?? 0, inp.denialCode);
  const track = inp.creditorType === 'collector'
    ? 'Track A — collector validation (FDCPA/FCEUA)'
    : 'Track B — direct dispute with original creditor/provider/insurer';

  const nsa501 = {
    emergencyOon: inp.emergencyOon,
    nonprofitHospital: inp.nonprofitHospital,
    ecaMoratoriumEnd: inp.firstStatementDate && parseISODate(inp.firstStatementDate) ? addDaysISO(inp.firstStatementDate, 120) : '',
    fapWindowEnd: inp.firstStatementDate && parseISODate(inp.firstStatementDate) ? addDaysISO(inp.firstStatementDate, 240) : '',
    fapAppliedDate: inp.fapAppliedDate,
  };

  const findings = [];
  const add = (rule_id, severity, message, citation) => findings.push({ rule_id, severity, message, citation: citation || '' });

  // SOL
  if (!inp.breachDate || !parseISODate(inp.breachDate)) {
    add('SOL-DATE-MISSING', 'WARN', 'No valid breach/default date entered — SOL cannot be computed. Add the date the debt first went into default.', '42 Pa.C.S. § 5525');
  } else if (sol.status === 'TIME_BARRED') {
    add('SOL-TIME-BARRED', 'HIGH', `SOL expired ${sol.expiration} (${inp.solYears}y from breach ${inp.breachDate}). Debt appears time-barred — use Template B and do not revive it by acknowledging payment.`, '42 Pa.C.S. § 5525');
  } else if (sol.status === 'EXPIRING_SOON') {
    add('SOL-EXPIRING-SOON', 'WARN', `SOL expires ${sol.expiration} — ${sol.daysRemaining} day(s) left from ${today}. Act before expiry; payments/acknowledgment can affect limitations.`, '42 Pa.C.S. § 5525');
  } else {
    add('SOL-ACTIVE', 'INFO', `SOL active until ${sol.expiration} (${sol.daysRemaining} day(s) from ${today}).`, '42 Pa.C.S. § 5525');
  }

  // routing
  if (inp.creditorType === 'collector') {
    add('ROUTE-TRACK-A', 'INFO', 'Collector billing — Track A: send FDCPA validation (30-day window from first notice) and PA FCEUA request (Templates A-1 + A-2).', '15 U.S.C. § 1692g; 73 P.S. § 2270.4');
  } else {
    add('ROUTE-TRACK-B', 'INFO', 'Original creditor/provider/insurer billing — Track B: dispute directly with the biller; request itemization and the specific denial rationale.', inp.creditorType === 'insurer' ? 'Plan appeal / external review' : 'Direct billing dispute');
  }

  // temporal validity
  if (inp.breachDate && parseISODate(inp.breachDate) && parseISODate(inp.breachDate) > parseISODate(today)) {
    add('TEMPORAL-FUTURE-DATE', 'HIGH', `Breach date ${inp.breachDate} is after today (${today}) — check for a typo before relying on the SOL result.`, 'Temporal validity');
  }
  if (inp.serviceDate && inp.firstStatementDate && parseISODate(inp.serviceDate) && parseISODate(inp.firstStatementDate) && inp.firstStatementDate < inp.serviceDate) {
    add('TEMPORAL-ORDER', 'WARN', `First statement (${inp.firstStatementDate}) precedes date of service (${inp.serviceDate}) — verify both dates.`, 'Temporal validity');
  }
  if (inp.fapAppliedDate && inp.firstStatementDate && parseISODate(inp.fapAppliedDate) && parseISODate(inp.firstStatementDate) && inp.fapAppliedDate < inp.firstStatementDate) {
    add('TEMPORAL-FAP-EARLY', 'WARN', `FAP application (${inp.fapAppliedDate}) precedes first statement (${inp.firstStatementDate}) — verify dates.`, 'Temporal validity; 501(r)');
  }

  // GFE
  if (gfe.ok) {
    if (gfe.status === 'PPDR_ELIGIBLE_OVER_400') {
      add('GFE-PPDR-400', 'WARN', `Variance ${gfe.variance} is at or over the $400.00 PPDR threshold — Patient-Provider Dispute Resolution may be available.`, '45 CFR 149.620');
    } else if (gfe.status === 'VARIANCE_UNDER_400_THRESHOLD') {
      add('GFE-VARIANCE-UNDER-400', 'INFO', `Billed exceeds the estimate by ${gfe.variance}, under the $400.00 PPDR threshold.`, '45 CFR 149.620');
    } else {
      add('GFE-AT-OR-BELOW', 'INFO', 'Final billed is at or below the Good Faith Estimate.', '45 CFR 149.620');
    }
  }

  // ingestion
  const denialSectionTouched = String(denialReasonRaw).trim() !== '' || String(input?.allowed || '').trim() !== '' || String(input?.paid || '').trim() !== '';
  if (denialSectionTouched && vague) {
    add('ING-VAGUE-DENIAL', 'WARN', 'Denial reason looks vague or like a placeholder — request the specific rationale and the code/definition relied on.', 'Ingestion check');
  }
  if (denialSectionTouched && zero) {
    add('ING-ZERO-PAYMENT', 'WARN', `Allowed ${formatCents(allowedCents ?? 0)} with $0.00 paid and no denial code — unexplained zero-payment anomaly.`, 'Ingestion check');
  }

  // MPFS
  if (mpfs) {
    if (mpfs.band === 'CRITICAL_OVERCHARGE') {
      add('MPFS-CRITICAL-OVERCHARGE', 'HIGH', `Billed exceeds MPFS allowable by ${mpfs.pct}% — over the 40% critical band. Request the allowable-based repricing.`, 'MPFS variance band');
    } else if (mpfs.band === 'POTENTIAL_AUDIT') {
      add('MPFS-POTENTIAL-AUDIT', 'WARN', `Billed exceeds MPFS allowable by ${mpfs.pct}% — in the 15–40% potential-audit band.`, 'MPFS variance band');
    } else {
      add('MPFS-PASS', 'INFO', `Billed vs MPFS allowable variance ${mpfs.pct}% — within the <15% pass band.`, 'MPFS variance band');
    }
  }

  // NSA
  if (inp.emergencyOon) {
    add('NSA-EMERGENCY-OON', 'WARN', 'Emergency/out-of-network billing flagged — No Surprises Act cost-sharing and QPA protections may apply. Use Template C and request the QPA calculation.', 'No Surprises Act');
  } else if (inp.debtType === 'surprise_billing') {
    add('NSA-REVIEW-SURPRISE', 'INFO', 'Marked as surprise/out-of-network billing without the emergency flag — confirm whether NSA protections apply.', 'No Surprises Act');
  }

  // 501(r)
  if (inp.nonprofitHospital) {
    if (!inp.firstStatementDate || !parseISODate(inp.firstStatementDate)) {
      add('501R-STATEMENT-MISSING', 'WARN', 'Nonprofit hospital billing flagged but no valid first-statement date — the 120/240-day 501(r) clocks cannot be computed.', 'IRS 501(r)');
    } else {
      add('501R-TIMELINE', 'INFO', `501(r): ECA moratorium ends ${nsa501.ecaMoratoriumEnd} (120d); FAP window ends ${nsa501.fapWindowEnd} (240d) from first statement ${inp.firstStatementDate}.`, 'IRS 501(r)');
      if (inp.fapAppliedDate && parseISODate(inp.fapAppliedDate)) {
        if (nsa501.fapWindowEnd && inp.fapAppliedDate > nsa501.fapWindowEnd) {
          add('501R-FAP-LATE', 'WARN', `FAP application (${inp.fapAppliedDate}) is after the 240-day window ended ${nsa501.fapWindowEnd} — verify eligibility handling.`, 'IRS 501(r)');
        } else {
          add('501R-FAP-APPLIED', 'INFO', `FAP application recorded ${inp.fapAppliedDate} — within the 240-day window. ECAs should be held while eligibility is determined.`, 'IRS 501(r)');
        }
      } else if (nsa501.ecaMoratoriumEnd && today > nsa501.ecaMoratoriumEnd) {
        add('501R-ECA-PERIOD', 'WARN', `Past the 120-day ECA moratorium (${nsa501.ecaMoratoriumEnd}). If no FAP application is on file, ECAs may be permitted after required notices — request FAP screening promptly (Template D).`, 'IRS 501(r)');
      }
      if (nsa501.fapWindowEnd && today > nsa501.fapWindowEnd) {
        add('501R-FAP-WINDOW-CLOSED', 'WARN', `240-day FAP window ended ${nsa501.fapWindowEnd}. Verify whether an earlier application/notice preserves assistance rights.`, 'IRS 501(r)');
      }
    }
  }

  if (!canHash) {
    add('PRIVACY-SECRET-SHORT', 'WARN', `HMAC secret is ${secretLen} byte(s); 16+ required. Pseudonyms show UNSET and saving is disabled — checks still ran.`, 'Privacy model');
  }
  if (notes !== notesRaw || denialReason !== denialReasonRaw) {
    add('PRIVACY-SCRUBBED', 'INFO', 'Free text contained SSN/phone/DOB/email-shaped strings — redacted before storage.', 'Privacy model');
  }

  const templates = selectTemplateIds(inp, sol, gfe.ok ? gfe : null);
  const echo = {
    creditorType: inp.creditorType, debtType: inp.debtType,
    breachDate: inp.breachDate, firstStatementDate: inp.firstStatementDate, serviceDate: inp.serviceDate,
    fapAppliedDate: inp.fapAppliedDate, emergencyOon: inp.emergencyOon, nonprofitHospital: inp.nonprofitHospital,
    gfe: gfe.ok ? gfe.gfe : '', billed: billedCents !== null ? formatCents(billedCents) : '',
    allowed: allowedCents !== null ? formatCents(allowedCents) : '', paid: paidCents !== null ? formatCents(paidCents) : '',
    mpfs: mpfsCents !== null ? formatCents(mpfsCents) : '',
    denialReason, denialCode: inp.denialCode, notes,
  };

  return {
    packet_type: 'keystone_dispute_packet',
    packet_kind: 'on_device_check_summary',
    schema_version: '1.0',
    packet_spec_version: '1',
    generated_at: now,
    source: 'miniapp_health_beta',
    engine: 'android-local',
    kind: 'health_beta_audit',
    pii_included: false,
    claim_id: pseudonyms.claim,
    status: 'draft',
    finding_count: findings.length,
    findings,
    pseudonyms,
    canHash,
    secretBytes: secretLen,
    track,
    sol,
    gfe: gfe.ok ? { gfe: gfe.gfe, billed: gfe.billed, variance: gfe.variance, status: gfe.status } : { ok: false, error: gfe.error },
    ingestion: { vague_denial: vague, zero_payment_anomaly: zero },
    mpfs,
    nsa501,
    templates,
    echo,
    disclaimer: DISCLAIMER,
  };
}

// ---------------------------------------------------------------- DOM wiring
function el(id) { return document.getElementById(id); }
function toast(msg) { if (AG?.ui?.toast) AG.ui.toast(msg); else console.log('toast:', msg); }
async function copyText(text, what = 'Copied') {
  try {
    if (AG?.device?.copy) await AG.device.copy(text);
    else if (navigator.clipboard) await navigator.clipboard.writeText(text);
    else throw new Error('clipboard unavailable');
    AG?.device?.haptic?.('success');
    toast(what);
  } catch (e) {
    console.error('copy failed', e);
    toast('Copy failed — long-press the text to select and copy manually');
  }
}
function fmtMoneyStr(s) { return s ? money(parseCents(s)) : '—'; }

function init() {
  let audits = storage.get('audits', []) || [];
  let chain = storage.get('chain', []) || [];
  let currentRecord = null;
  let currentTab = 'audit';

  const $ = {
    secret: el('secretInput'), secretHint: el('secretHint'),
    memberId: el('memberId'), claimRef: el('claimRef'), providerId: el('providerId'),
    creditorType: el('creditorType'), debtType: el('debtType'),
    breachDate: el('breachDate'), solYears: el('solYears'), serviceDate: el('serviceDate'), firstStatementDate: el('firstStatementDate'),
    gfe: el('gfeInput'), billed: el('billedInput'), allowed: el('allowedInput'), paid: el('paidInput'), mpfs: el('mpfsInput'),
    denial: el('denialInput'), denialCode: el('denialCodeInput'),
    emergencyOon: el('emergencyOon'), nonprofit: el('nonprofitHospital'), fapDate: el('fapDate'), notes: el('notesInput'),
    auditMsg: el('auditMsg'), saveBtn: el('saveAuditBtn'),
  };

  function updateSecretHint() {
    const n = secretByteLength($.secret.value);
    $.secretHint.textContent = n >= 16
      ? `Secret length: ${n} bytes ✓ (session only — never stored). Hashing enabled.`
      : `Secret length: ${n} byte(s) — 16+ required to hash. Checks still run; pseudonyms show UNSET and saving stays disabled.`;
    if (currentRecord) $.saveBtn.disabled = !(currentRecord.canHash && n >= 16);
  }
  $.secret.addEventListener('input', updateSecretHint);
  el('clearSecretBtn').addEventListener('click', () => {
    $.secret.value = '';
    updateSecretHint();
    if (currentRecord) $.saveBtn.disabled = true;
    toast('Secret cleared from memory');
    $.secret.focus();
  });

  function readInput() {
    return {
      memberId: $.memberId.value, claimRef: $.claimRef.value, providerId: $.providerId.value,
      creditorType: $.creditorType.value, debtType: $.debtType.value,
      breachDate: $.breachDate.value, solYears: $.solYears.value,
      serviceDate: $.serviceDate.value, firstStatementDate: $.firstStatementDate.value,
      gfe: $.gfe.value, billed: $.billed.value, allowed: $.allowed.value, paid: $.paid.value, mpfs: $.mpfs.value,
      denialReason: $.denial.value, denialCode: $.denialCode.value,
      emergencyOon: $.emergencyOon.checked, nonprofitHospital: $.nonprofit.checked,
      fapAppliedDate: $.fapDate.value, notes: $.notes.value,
    };
  }

  function renderFindings(record) {
    const wrap = el('findingsList');
    wrap.innerHTML = '';
    for (const f of record.findings || []) {
      const row = document.createElement('div'); row.className = 'finding-row';
      const badge = document.createElement('span');
      badge.className = 'ag-badge sev-' + (f.severity || 'INFO');
      badge.textContent = f.severity || 'INFO';
      const txt = document.createElement('span'); txt.className = 'txt';
      const strong = document.createElement('b'); strong.textContent = f.rule_id + ': ';
      txt.append(strong, document.createTextNode(f.message));
      if (f.citation) {
        const c = document.createElement('span'); c.className = 'sev-cite'; c.textContent = f.citation;
        txt.appendChild(c);
      }
      row.append(badge, txt);
      wrap.appendChild(row);
    }
    el('findingsEmpty').hidden = (record.findings || []).length > 0;
  }

  function renderTemplates(record) {
    const sel = el('templateSel');
    sel.innerHTML = '';
    const list = buildTemplates(record);
    if (!list.length) {
      const opt = document.createElement('option'); opt.value = ''; opt.textContent = 'No template routed for this audit — see Guide';
      sel.appendChild(opt);
      el('templateOut').textContent = 'No template routed. Collector → A-1/A-2 · time-barred → B · emergency/PPDR → C · nonprofit → D.';
      return list;
    }
    for (const t of list) {
      const opt = document.createElement('option'); opt.value = t.id; opt.textContent = t.title;
      sel.appendChild(opt);
    }
    sel.value = list[0].id;
    el('templateOut').textContent = list[0].text;
    return list;
  }
  let visibleTemplates = [];
  el('templateSel').addEventListener('change', () => {
    const t = visibleTemplates.find(x => x.id === el('templateSel').value);
    el('templateOut').textContent = t ? t.text : 'No template selected.';
  });
  el('copyTemplateBtn').addEventListener('click', () => copyText(el('templateOut').textContent, 'Template copied'));
  el('shareTemplateBtn').addEventListener('click', async () => {
    const text = el('templateOut').textContent;
    if (AG?.device?.share) await AG.device.share({ title: 'keystone-template.txt', text });
    else copyText(text);
  });

  el('runAuditBtn').addEventListener('click', () => {
    const secret = $.secret.value; // session memory only — never storage.set
    currentRecord = auditClaim(readInput(), secret, new Date().toISOString());
    const r = currentRecord;
    el('auditOut').hidden = false;
    el('sumTrack').textContent = r.track.split(' —')[0];
    el('sumSol').textContent = r.sol.status + (r.sol.expiration ? ` · ${r.sol.expiration}` : '');
    el('sumGfe').textContent = r.gfe.status ? `${r.gfe.status} (${r.gfe.variance || '—'})` : '—';
    el('sumMpfs').textContent = r.mpfs ? `${r.mpfs.band} (${r.mpfs.pct}%)` : '—';
    el('summaryOut').textContent =
      `track = ${r.track}\n` +
      `pseudonyms = member ${r.pseudonyms.member || '(empty)'} | claim ${r.pseudonyms.claim || '(empty)'} | provider ${r.pseudonyms.provider || '(empty)'}\n` +
      `sol: breach ${r.sol.breachDate || '—'} +${r.sol.solYears}y → expires ${r.sol.expiration || '—'} [${r.sol.status}${r.sol.daysRemaining !== null ? `, ${r.sol.daysRemaining} day(s)` : ''}]\n` +
      `gfe: ${r.gfe.ok === false ? r.gfe.error : `estimate ${r.gfe.gfe} billed ${r.gfe.billed} variance ${r.gfe.variance} → ${r.gfe.status}`}\n` +
      `ingestion: vague_denial=${r.ingestion.vague_denial} zero_payment_anomaly=${r.ingestion.zero_payment_anomaly}\n` +
      `mpfs: ${r.mpfs ? `variance ${r.mpfs.pct}% → ${r.mpfs.band}` : 'not computed (enter MPFS allowable + billed)'}\n` +
      `nsa501: emergencyOon=${r.nsa501.emergencyOon} nonprofit=${r.nsa501.nonprofitHospital}` + (r.nsa501.nonprofitHospital ? ` ecaEnd=${r.nsa501.ecaMoratoriumEnd || '—'} fapEnd=${r.nsa501.fapWindowEnd || '—'}` : '') + '\n' +
      `templates routed: ${r.templates.length ? r.templates.join(', ') : '(none)'}\n` +
      `pii_included = false · secretBytes = ${r.secretBytes} (secret itself never stored)`;
    renderFindings(r);
    visibleTemplates = renderTemplates(r);
    $.saveBtn.disabled = !r.canHash;
    $.auditMsg.textContent = r.canHash
      ? 'Audit complete — pseudonyms hashed. Save to keep the pseudonymized record + chain entry.'
      : 'Audit complete, but secret is under 16 bytes: pseudonyms are UNSET and saving is disabled. Enter a 16+ byte secret and re-run.';
    $.auditMsg.classList.toggle('ok', r.canHash);
    AG?.device?.haptic?.('success');
    el('auditOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  el('saveAuditBtn').addEventListener('click', () => {
    if (!currentRecord || !currentRecord.canHash) { toast('Run the audit with a 16+ byte secret first'); return; }
    const rec = { ...currentRecord, saved_at: new Date().toISOString() };
    audits.unshift(rec);
    storage.set('audits', audits);
    chain = appendToChain(chain, {
      ts: rec.saved_at, kind: 'audit_saved',
      claim_pseudo: rec.pseudonyms.claim || '',
      finding_count: rec.finding_count,
      rule_ids: (rec.findings || []).map(f => f.rule_id),
    });
    storage.set('chain', chain);
    $.auditMsg.textContent = `Saved pseudonymized audit + chain entry #${chain.length} (${chain[chain.length - 1].hash.slice(0, 12)}…).`;
    $.auditMsg.classList.add('ok');
    AG?.device?.haptic?.('success');
    toast('Audit saved (pseudonyms only)');
    renderLog();
  });

  function renderLog() {
    const wrap = el('logList');
    wrap.innerHTML = '';
    el('logStats').textContent = audits.length ? `${audits.length} saved audit(s) · chain length ${chain.length} (this phone only)` : '';
    for (const rec of audits) {
      const card = document.createElement('div'); card.className = 'ag-card ag-card-outlined lib-card';
      const head = document.createElement('div'); head.className = 'lib-head';
      const title = document.createElement('span'); title.className = 'lib-title';
      title.textContent = rec.pseudonyms?.claim || '(no claim pseudonym)';
      const badge = document.createElement('span'); badge.className = 'ag-badge ag-badge-primary';
      badge.textContent = rec.sol?.status || '—';
      head.append(title, badge);
      const meta = document.createElement('div'); meta.className = 'lib-meta';
      for (const t of [rec.track?.split(' —')[0] || '?', `${rec.finding_count ?? (rec.findings || []).length} findings`, (rec.templates || []).join(', ') || 'no templates', String(rec.saved_at || rec.generated_at || '').slice(0, 19).replace('T', ' ')]) {
        const b = document.createElement('span'); b.className = 'ag-badge ag-badge-neutral'; b.textContent = t; meta.appendChild(b);
      }
      const actions = document.createElement('div'); actions.className = 'lib-actions';
      const tpl = document.createElement('button');
      tpl.type = 'button'; tpl.className = 'ag-btn ag-btn-tonal'; tpl.textContent = 'View templates';
      tpl.addEventListener('click', () => {
        visibleTemplates = renderTemplates(rec);
        showTab('templates');
      });
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'ag-btn ag-btn-tonal'; copy.textContent = 'Copy JSON';
      copy.addEventListener('click', () => copyText(JSON.stringify(rec, null, 2) + '\n'));
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'ag-btn ag-btn-danger'; del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        const ok = AG?.ui?.confirm
          ? await AG.ui.confirm({ title: 'Delete this saved audit?', message: 'The hash chain is append-only and will not be rewritten.', ok: 'Delete', destructive: true })
          : confirm('Delete this saved audit? Chain entry remains.');
        if (!ok) return;
        audits = audits.filter(x => x !== rec);
        storage.set('audits', audits);
        renderLog(); toast('Deleted (chain unchanged)');
      });
      actions.append(tpl, copy, del);
      card.append(head, meta, actions);
      wrap.appendChild(card);
    }
    el('logEmpty').hidden = audits.length > 0;
    const cw = el('chainList');
    cw.innerHTML = '';
    if (!chain.length) cw.innerHTML = '<p class="ag-caption ag-muted">Chain is empty — save an audit to append the genesis entry.</p>';
    for (const e of chain) {
      const div = document.createElement('div'); div.className = 'chain-row';
      div.textContent = `#${e.seq} ${String(e.ts || '').slice(0, 19).replace('T', ' ')} · ${e.kind} · findings ${e.finding_count} · hash ${String(e.hash || '').slice(0, 16)}… · prev ${String(e.prev_hash || '').slice(0, 12)}…`;
      cw.appendChild(div);
    }
  }

  el('verifyChainBtn').addEventListener('click', () => {
    const v = verifyChain(chain);
    el('chainResult').textContent = v.ok
      ? `✓ Chain verified — ${v.count} entr${v.count === 1 ? 'y' : 'ies'}, all hashes + links match.`
      : `✗ Chain BROKEN (${v.count} entries):\n${v.issues.join('\n')}`;
    AG?.device?.haptic?.(v.ok ? 'success' : 'error');
  });
  el('exportLogBtn').addEventListener('click', () => copyText(JSON.stringify({ audits, chain }, null, 2) + '\n', 'Audits + chain JSON copied'));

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
      if (currentTab !== 'audit') { showTab('audit'); return true; }
      return false;
    });
  }

  globalThis.__keystoneBeta = {
    auditClaim, buildTemplates, verifyChain, sha256Hex, hmacSha256Hex, pseudonymFor,
    scrubText, parseCents, formatCents, addYearsISO, addDaysISO, solStatus, mpfsBand,
    evaluateGfe, isVagueDenialReason, hasZeroPaymentAnomaly, canonicalJson, appendToChain,
    state: () => ({ audits: audits.length, chain: chain.length, canHashNow: secretByteLength($.secret.value) >= 16, hasCurrent: !!currentRecord }),
    debugRecord: () => currentRecord,
    storedAudits: () => audits,
    storedChain: () => chain,
  };

  updateSecretHint();
  renderLog();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
