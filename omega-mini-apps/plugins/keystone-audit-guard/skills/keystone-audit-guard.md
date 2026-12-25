---
name: Keystone audit guard
description: Run the data-dark-pattern safeguards on Keystone-style audit/ingestion work with the keystone-audit-guard MCP tools (audit_claim, audit_outliers, dedupe_records, audit_regex_safety, analyze_ca_script). Catches vague-denial masking, zero-payment limbo, GFE $400 variance, statistical baseline poisoning, replay duplicates, temporal/version blindness, and ReDoS patterns; statically analyzes rooted-Android CA bind-mount scripts without executing them.
---

# Keystone Audit Guard — how to use this plugin

This plugin encodes the safeguards from the "data dark patterns" analysis, checked against the real
Keystone Android code (`IngestionChecks`, `GfeThreshold`, packet builder). Use the tools in this order
for an ingestion/audit task. Findings are informational flags for review, not legal conclusions.

Detail file (read with `get_skill_file`, skill `keystone-audit-guard`): `troubleshooting.md` —
the article-to-code mapping table, known gaps, and test vectors.

## 0. Check the tools

You need `audit_claim`, `audit_outliers`, `dedupe_records`, `audit_regex_safety`,
`analyze_ca_script` (MCP server `keystone-audit-guard`). If missing, tell the user to add it under
MCP settings → Custom AntiGem Plugin MCP → *Keystone Audit Guard*, then reload tools / new chat.

## 1. Per-claim checks — `audit_claim`

Pass amounts as decimal **strings** (`"1200.00"`, exact cents). One call checks:
`paid <= allowed <= billed` invariant, vague/placeholder denial reasons (same blacklist +
8-char minimum + token rule as `IngestionChecks`), zero-payment-without-denial-code
(`ING-ZERO-PAYMENT`), and — when `gfe` is given — the $400 PPDR variance status.
Include `date_of_service` + `rules_effective_date` + `rules_deletion_date` to catch
wrong-version evaluation, and always stamp `rules_version`. A claim with no
`rules_version` gets an INFO provenance finding. Never send raw member PII — tokenized IDs only.
The last audit's rule IDs are kept in plugin storage as a summary.

## 2. Batch statistics — `audit_outliers`

Before trusting any mean/stddev flag on charge batches, run `audit_outliers` (≥8 values).
It reports classic Z-score **and** robust MAD/IQR flags with their stats; only
**consensus (≥2 of 3 methods)** should confirm an anomaly. This defuses outlier flooding
that stretches a lone Z-score baseline. Calibrate thresholds on backtests before enforcing.

## 3. Replay protection — `dedupe_records`

Before ingesting a batch, canonicalize and hash each record
(`policy_token | service_date | provider | billed-cents`, SHA-256). Duplicate groups come
back as hash + indices (the policy token is never echoed).
Ingest idempotently around that composite key (`INSERT OR IGNORE` / upsert-by-hash) so
re-uploads and whitespace-variant replays have zero side effects.

## 4. Regex safety — `audit_regex_safety`

Screen every new sanitization/denial-matching pattern before deployment: lookarounds and
backreferences are HIGH/WARN, nested quantifiers and repeated alternations WARN.
Flatten to one consolidated non-capturing pattern, cap input length, and keep guard
vectors (legit codes/SKUs/UUIDs must not be stripped — cf. Keystone's `1/column 2` tests).

## 5. Rooted-Android CA scripts — `analyze_ca_script` (static only)

Paste the script text; the tool **never executes it**. It flags unguarded `rm -rf "$VAR"`,
missing certificate fingerprint verification, unbind-before-bind windows, zygote
enumeration races, missing `set -e`, network downloads, and reboot-only persistence.
A system-trusted CA is trusted by every app — only link certificates whose fingerprint
was verified out-of-band, and review the full installer head (temp dir + cert provenance)
before running any rooted variant. This plugin only analyzes; running such scripts is a
separate, explicit user decision on their device.
