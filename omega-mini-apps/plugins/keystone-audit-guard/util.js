// Shared helpers: exact-cents money, fingerprints, Keystone ingestion checks.
export const DISCLAIMER = 'Informational only. Not legal advice. Verify dates, amounts, and eligibility before sending any dispute.';
export const VAGUE_TOKENS = new Set(['', 'N/A', 'NA', 'NONE', 'NULL', 'OTHER', 'OTHERS', 'MISC', 'MISCELLANEOUS', 'UNKNOWN', 'PENDING', 'TBD']);

export function text(value) {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}
export function fail(error) {
  return { isError: true, content: [{ type: 'text', text: JSON.stringify({ success: false, error }, null, 2) }] };
}
export function validateArgs(args, allowed) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('arguments must be an object');
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error('unexpected argument: ' + k);
}
export async function sha256hex(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s)));
  return [...new Uint8Array(d)].map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}
// Exact decimal -> integer cents, HALF_UP at the cent (mirrors BigDecimal setScale(2, HALF_UP)).
export function parseCents(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(/[$,]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const parts = body.split('.');
  const intPart = parts[0], fracPart = parts[1] || '';
  let cents = BigInt(intPart) * 100n + BigInt((fracPart + '00').slice(0, 2));
  if (fracPart[2] && fracPart[2] >= '5') cents += 1n;
  const n = Number(cents);
  return neg ? -n : n;
}
export function formatCents(c) {
  const sign = c < 0 ? '-' : '';
  const a = Math.abs(Math.trunc(c));
  return sign + Math.floor(a / 100) + '.' + String(a % 100).padStart(2, '0');
}
// Port of Keystone IngestionChecks.isVagueDenialReason.
export function isVagueDenialReason(reason) {
  if (reason === null || reason === undefined) return true;
  const cleaned = String(reason).trim().toUpperCase().replace(/\s+/g, ' ');
  if (VAGUE_TOKENS.has(cleaned) || cleaned.length < 8) return true;
  const tokens = cleaned.match(/[A-Z0-9]+(?:\/[A-Z0-9]+)*/g) || [];
  return tokens.length > 0 && tokens.every(function (t) { return VAGUE_TOKENS.has(t); });
}
export function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const p = s.split('-').map(Number);
  if (p[1] < 1 || p[1] > 12 || p[2] < 1 || p[2] > 31) return false;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}
