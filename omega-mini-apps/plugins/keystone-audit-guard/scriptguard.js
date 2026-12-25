// audit_regex_safety + analyze_ca_script: static screening only.
// Nothing here executes the analyzed text; no shell, no network.
import { text, validateArgs } from './util.js';

export async function auditRegexSafety(args) {
  validateArgs(args, ['pattern']);
  const pattern = String(args.pattern ?? '');
  if (!pattern) throw new Error('pattern is required');
  if (pattern.length > 500) throw new Error('pattern exceeds 500 chars — flatten it first');
  const findings = [];
  if (/\(\?[=!<]/.test(pattern) || /\(\?<[!=]/.test(pattern)) {
    findings.push({ severity: 'HIGH', rule_id: 'REDOS-LOOKAROUND', message: 'Lookahead/lookbehind found — ban lookarounds in favor of linear scans; they are a classic catastrophic-backtracking vector.' });
  }
  if (/\\[1-9]/.test(pattern)) {
    findings.push({ severity: 'WARN', rule_id: 'REDOS-BACKREFERENCE', message: 'Backreference found — combined with quantifiers this can backtrack explosively on crafted input.' });
  }
  if (/\([^()]*[+*][^()]*\)[+*]/.test(pattern)) {
    findings.push({ severity: 'WARN', rule_id: 'REDOS-NESTED-QUANTIFIER', message: 'Nested quantifier heuristic match (a quantified group containing a quantifier) — test with evil inputs (e.g. long non-matching prefixes) before deploying.' });
  }
  const alternatives = (pattern.match(/\|/g) || []).length;
  if (alternatives >= 3 && /\)[+*]/.test(pattern)) {
    findings.push({ severity: 'WARN', rule_id: 'REDOS-ALTERNATION-REPEAT', message: 'Repeated alternation group with ' + alternatives + ' branches — prefer a single consolidated non-capturing pattern over N separate regexes, and guard-test it.' });
  }
  if (pattern.length > 200) {
    findings.push({ severity: 'INFO', rule_id: 'REDOS-LONG-PATTERN', message: 'Pattern is long (' + pattern.length + ' chars) — consider flattening into one consolidated (?:p1|p2) group or a linear scan.' });
  }
  const safe = !findings.some(function (f) { return f.severity === 'WARN' || f.severity === 'HIGH'; });
  return text({
    success: true, safe, patternLength: pattern.length, findings,
    note: 'Heuristic screen, not a proof. For any flagged pattern, run guard vectors (long non-matching inputs, legitimate codes/SKUs/UUIDs) and enforce an input-length cap + timeout at the call site.',
  });
}

export async function analyzeCaScript(args) {
  validateArgs(args, ['script']);
  const script = String(args.script ?? '');
  if (!script.trim()) throw new Error('script is required');
  if (script.length > 50000) throw new Error('script exceeds 50000 chars');
  const findings = [];
  const has = function (re) { return re.test(script); };
  const binds = has(/--bind/) && has(/cacerts/);
  const unbinds = has(/umount/);
  const usesNsenter = has(/nsenter/);
  const mentionsZygote = has(/zygote/);
  if (binds) findings.push({ severity: 'INFO', rule_id: 'CA-NAMESPACE-BIND', message: 'Bind-mounts a CA directory (cacerts) — propagation into per-app mount namespaces is the intended mechanism.' });
  if (usesNsenter) findings.push({ severity: 'INFO', rule_id: 'CA-NSENTER', message: 'Uses nsenter to enter other processes mount namespaces (zygote + children). Processes started after enumeration may be missed.' });
  if (mentionsZygote && has(/pidof|ps\s+-o\s+PID\s+-P/)) findings.push({ severity: 'INFO', rule_id: 'CA-ENUMERATION-RACE', message: 'Enumerates zygote children once — apps forked later inherit zygotes namespace, but apps in fresh namespaces created afterwards can slip past.' });
  // unbind before bind window
  const umountIdx = script.search(/umount/);
  const bindIdx = script.search(/--bind/);
  if (umountIdx >= 0 && bindIdx > umountIdx) {
    findings.push({ severity: 'WARN', rule_id: 'CA-UNBIND-WINDOW', message: 'Unbind (umount) happens before the new bind — a brief window per namespace where the custom CA is absent (failures/fallback depending on the app).' });
  } else if (unbinds && binds) {
    findings.push({ severity: 'WARN', rule_id: 'CA-UNBIND-PRESENT', message: 'Script unbinds previous mounts — check it cannot strip the stock trust store if the bind then fails.' });
  }
  if (!has(/sha256sum|openssl\s+x509|fingerprint/i)) {
    findings.push({ severity: 'WARN', rule_id: 'CA-NO-FINGERPRINT-CHECK', message: 'No certificate fingerprint/subject verification found in the text — provenance of the CA being installed as a system trust anchor is unchecked here. Verify the cert hash out-of-band before linking it everywhere.' });
  }
  // rm -rf on a variable
  const rmMatch = script.match(/rm\s+-[a-zA-Z]*rf[a-zA-Z]*\s+"?\$\{?(\w+)\}?\"?/);
  if (rmMatch) {
    const v = rmMatch[1];
    const guarded = script.includes('[ -n "$' + v + '" ]') || script.includes('[ -n "${' + v + '}" ]') || new RegExp('\\$\\{?' + v + '\\}?[:?+]').test(script);
    const mktempMade = has(new RegExp(v + '=[^\\n]*mktemp'));
    if (mktempMade) findings.push({ severity: 'INFO', rule_id: 'CA-RM-RF-MKTEMP', message: 'rm -rf targets $' + v + ', which is created via mktemp — acceptable shape; keep the variable quoted.' });
    else if (guarded) findings.push({ severity: 'INFO', rule_id: 'CA-RM-RF-GUARDED', message: 'rm -rf on $' + v + ' appears guarded by a non-empty check.' });
    else findings.push({ severity: 'HIGH', rule_id: 'CA-RM-RF-VAR', message: 'rm -rf on unguarded variable $' + v + ' — if that variable is ever empty/unset/unexpected, this deletes the wrong tree. Require a [ -n "$' + v + '" ] guard (and never "/" ).' });
  }
  const persistent = has(/magisk|post-fs-data|systemless|overlayfs|\/system\/etc\/security\/cacerts\s+(install|copy|cp)\b/i);
  if (binds && !persistent) {
    findings.push({ severity: 'INFO', rule_id: 'CA-TEMPORARY', message: 'Bind-mount only — effective until reboot (or namespace teardown), not a persistent system install.' });
  }
  if (!has(/set\s+-[a-zA-Z]*e/)) {
    findings.push({ severity: 'INFO', rule_id: 'CA-NO-SET-E', message: 'No set -e / error abort seen — partial failures (some namespaces linked, some not) can pass silently.' });
  }
  if (has(/curl|wget/) && has(/ssl|\.pem|\.crt|cacert/i)) {
    findings.push({ severity: 'WARN', rule_id: 'CA-DOWNLOAD', message: 'Script downloads certificate material over the network — pin the expected fingerprint of whatever is fetched.' });
  }
  const risk = findings.some(function (f) { return f.severity === 'HIGH'; }) ? 'high'
    : findings.some(function (f) { return f.severity === 'WARN'; }) ? 'elevated' : 'low';
  return text({
    success: true,
    mode: 'static-analysis-only',
    executesScript: false,
    risk,
    detected: { bindMountsCacerts: binds, usesNsenter, mentionsZygote, unbindsExisting: unbinds, downloadsMaterial: has(/curl|wget/) },
    findings,
    note: 'Static text analysis only — nothing was executed. A system-trusted CA is trusted by every app; only link certificates whose fingerprint you verified out-of-band, and review the full installer head (TMP/cert provenance) before running any rooted variant.',
  });
}
