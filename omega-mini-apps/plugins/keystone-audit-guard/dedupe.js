// dedupe_records: replay/re-ingestion detection via canonical composite SHA-256.
// Key uses the caller-supplied TOKENIZED policy id (never raw member identifiers);
// the policy token itself is never echoed back — only its composite hash.
import { text, validateArgs, sha256hex, parseCents, formatCents, validDate } from './util.js';

export async function dedupeRecords(args) {
  validateArgs(args, ['records']);
  const records = args.records;
  if (!Array.isArray(records) || records.length < 1 || records.length > 1000) throw new Error('records must be an array of 1 to 1000 records');
  const groups = new Map();
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (!r || typeof r !== 'object') throw new Error('records[' + i + '] must be an object');
    for (const k of Object.keys(r)) if (!['policy_token', 'service_date', 'provider', 'billed'].includes(k)) throw new Error('records[' + i + '] unexpected field: ' + k);
    const token = String(r.policy_token || '').trim();
    const date = String(r.service_date || '').trim();
    const provider = String(r.provider || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const cents = parseCents(r.billed);
    if (!token) throw new Error('records[' + i + '].policy_token is required (tokenized id only)');
    if (!validDate(date)) throw new Error('records[' + i + '].service_date must be YYYY-MM-DD');
    if (!provider) throw new Error('records[' + i + '].provider is required');
    if (cents === null) throw new Error('records[' + i + '].billed must be a decimal amount string');
    const composite = token + '|' + date + '|' + provider + '|' + formatCents(cents);
    const hash = await sha256hex(composite);
    if (!groups.has(hash)) groups.set(hash, { hash, indices: [], representative: { service_date: date, provider, billed: formatCents(cents) } });
    groups.get(hash).indices.push(i);
  }
  const duplicateGroups = [...groups.values()]
    .filter(function (g) { return g.indices.length > 1; })
    .map(function (g) { return { hash: g.hash, count: g.indices.length, indices: g.indices, representative: g.representative }; });
  return text({
    success: true,
    total: records.length,
    uniqueCount: groups.size,
    duplicateCount: records.length - groups.size,
    duplicateGroups,
    idempotency: 'Ingest with INSERT OR IGNORE (or upsert-by-hash) on this composite key: re-uploads and whitespace-only variants yield zero side effects instead of double-counting.',
  });
}
