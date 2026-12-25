// audit_claim: per-record ingestion safeguards (invariant, vague denial,
// zero-payment, GFE $400 variance, temporal validity + version stamp).
import { text, validateArgs, parseCents, formatCents, isVagueDenialReason, validDate, DISCLAIMER } from './util.js';

export async function auditClaim(args) {
  validateArgs(args, ['billed', 'allowed', 'paid', 'gfe', 'denial_reason', 'denial_code', 'date_of_service', 'rules_effective_date', 'rules_deletion_date', 'rules_version']);
  const cents = {};
  for (const field of ['billed', 'allowed', 'paid']) {
    cents[field] = parseCents(args[field]);
    if (cents[field] === null) throw new Error(field + ' must be a decimal amount string like "1200.00"');
  }
  const findings = [];
  if (cents.billed < 0 || cents.allowed < 0 || cents.paid < 0) {
    findings.push({ severity: 'WARN', rule_id: 'FIN-NEGATIVE-INPUT', message: 'Negative amounts are invalid inputs: billed=' + formatCents(cents.billed) + ' allowed=' + formatCents(cents.allowed) + ' paid=' + formatCents(cents.paid) + '.' });
  }
  if (!(cents.paid <= cents.allowed && cents.allowed <= cents.billed)) {
    findings.push({ severity: 'WARN', rule_id: 'FIN-INVARIANT', message: 'Invariant paid<=allowed<=billed violated: paid=' + formatCents(cents.paid) + ' allowed=' + formatCents(cents.allowed) + ' billed=' + formatCents(cents.billed) + '.' });
  }
  const hasDenialReason = Object.prototype.hasOwnProperty.call(args, 'denial_reason');
  const vague = isVagueDenialReason(hasDenialReason ? args.denial_reason : '');
  if (hasDenialReason && vague) {
    findings.push({ severity: 'WARN', rule_id: 'ING-VAGUE-DENIAL', message: 'Denial reason is vague/placeholder (blacklist or <8 chars): request the specific rationale.' });
  }
  const zeroPayment = cents.allowed > 0 && cents.paid === 0 && !String(args.denial_code ?? '').trim();
  if (zeroPayment) {
    findings.push({ severity: 'WARN', rule_id: 'ING-ZERO-PAYMENT', message: 'Allowed ' + formatCents(cents.allowed) + ' with $0.00 paid and no denial code (article name: PA_ZERO_PAYMENT) — unexplained zero-payment limbo.' });
  }
  let gfe = null;
  if (args.gfe !== undefined && args.gfe !== null && String(args.gfe).trim() !== '') {
    const g = parseCents(args.gfe);
    if (g === null) throw new Error('gfe must be a decimal amount string');
    if (g < 0 || cents.billed < 0) {
      findings.push({ severity: 'WARN', rule_id: 'FIN-NEGATIVE-INPUT', message: 'GFE check requires non-negative estimate and billed amounts.' });
    } else {
      const variance = cents.billed - g;
      const status = variance >= 40000 ? 'PPDR_ELIGIBLE_OVER_400' : variance > 0 ? 'VARIANCE_UNDER_400_THRESHOLD' : 'AT_OR_BELOW_GFE';
      gfe = { estimate: formatCents(g), billed: formatCents(cents.billed), variance: formatCents(variance), status, threshold: '400.00' };
      if (status === 'PPDR_ELIGIBLE_OVER_400') findings.push({ severity: 'WARN', rule_id: 'GFE-PPDR-400', message: 'Variance ' + gfe.variance + ' is at or over the $400.00 PPDR threshold (45 CFR 149.620).' });
      else if (status === 'VARIANCE_UNDER_400_THRESHOLD') findings.push({ severity: 'INFO', rule_id: 'GFE-VARIANCE-UNDER-400', message: 'Billed exceeds the estimate by ' + gfe.variance + ', under the $400.00 PPDR threshold.' });
    }
  }
  const temporalGiven = ['date_of_service', 'rules_effective_date', 'rules_deletion_date'].some(function (k) { return args[k] !== undefined && args[k] !== null && String(args[k]).trim() !== ''; });
  if (temporalGiven) {
    const dos = args.date_of_service, eff = args.rules_effective_date, del = args.rules_deletion_date;
    if (!validDate(dos) || !validDate(eff) || !validDate(del)) {
      findings.push({ severity: 'WARN', rule_id: 'TEMP-DATE-INVALID', message: 'Temporal check needs all of date_of_service, rules_effective_date, rules_deletion_date as valid YYYY-MM-DD dates.' });
    } else if (!(eff <= dos && dos < del)) {
      findings.push({ severity: 'WARN', rule_id: 'TEMP-DATE-RANGE', message: 'Date of service ' + dos + ' is outside rule validity [' + eff + ', ' + del + ') — evaluating against the wrong rules version.' });
    }
  }
  if (!String(args.rules_version || '').trim()) {
    findings.push({ severity: 'INFO', rule_id: 'TEMP-RULES-VERSION-MISSING', message: 'No rules_version stamp supplied — record rules_version/audit_run_id alongside flags for appeal-grade provenance.' });
  }
  const flagged = findings.some(function (f) { return f.severity === 'WARN' || f.severity === 'HIGH'; });
  const result = {
    success: true,
    status: flagged ? 'flagged' : 'clear',
    amounts: { billed: formatCents(cents.billed), allowed: formatCents(cents.allowed), paid: formatCents(cents.paid) },
    gfe_check: gfe,
    ingestion: { vague_denial: vague, zero_payment_anomaly: zeroPayment, denial_code_present: !!String(args.denial_code ?? '').trim() },
    temporal: temporalGiven ? { date_of_service: args.date_of_service || null, rules_effective_date: args.rules_effective_date || null, rules_deletion_date: args.rules_deletion_date || null, rules_version: String(args.rules_version || '').trim() || null } : null,
    finding_count: findings.length,
    findings,
    disclaimer: DISCLAIMER,
  };
  try {
    await chrome.storage.local.set({ lastAudit: { at: new Date().toISOString(), status: result.status, finding_count: result.finding_count, rule_ids: findings.map(function (f) { return f.rule_id; }) } });
  } catch (e) { /* storage is best-effort */ }
  return text(result);
}
