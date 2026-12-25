# Article safeguards vs. Keystone code — mapping and test vectors

Detail file for skill `keystone-audit-guard`. Source analysis: the user's pasted
"data dark patterns" article checked against the Keystone Android code on this device
(`IngestionChecks.kt`, `GfeThreshold.kt`, `MainActivity` packet builder, schemas, tests).

## Mapping

| Article safeguard | Status in inspected Android code | Plugin tool |
|---|---|---|
| Vague-denial blacklist | Done, stricter than article: tokens "" N/A NA NONE NULL OTHER OTHERS MISC MISCELLANEOUS UNKNOWN PENDING TBD; min length 8 (article said >5); single consolidated token regex, all-tokens-placeholder rule | `audit_claim` (ported logic, tested against the Kotlin vectors) |
| Zero-payment limbo | Done: allowed>0, paid=0, no denial code. Android emits boolean `zero_payment_anomaly` (article names it `PA_ZERO_PAYMENT`); no 30-day counter in Android code | `audit_claim` → `ING-ZERO-PAYMENT` |
| Financial integrity | Mostly: BigDecimal cents HALF_UP, non-negative required (throws). `paid<=allowed<=billed` not enforced as an invariant in GFE check; ingestion screen coerces unparseable amounts to $0 | `audit_claim` → `FIN-INVARIANT`, `FIN-NEGATIVE-INPUT` |
| Deterministic hashing | Schema-level done: evidence_record requires 64-hex sha256 + uid + collected_at | `dedupe_records` (composite SHA-256); evidence sha format is checked in the Keystone Packet Builder mini app |
| Replay/idempotency | Not verified in inspected files (ledger import via SafLedgerStore, tokenized). Article key example uses policy_id — must use tokenized IDs in Keystone design | `dedupe_records` |
| Statistical poisoning | Absent from inspected Android code (deterministic rules only). Gap if the Python engine relies on a lone Z-score | `audit_outliers` (MAD + IQR + Z, ≥2-of-3 consensus) |
| ReDoS / flattening | Low risk as written: one linear regex on short strings, no lookarounds; tests include slash-code false-positive guards | `audit_regex_safety` |
| Temporal/versioning | Partial: packets stamp schema_version/spec/generated_at/engine/source; no rules_version/sbc_hash/audit_run_id in Android packet fields (evidence audit_run_id optional) | `audit_claim` → `TEMP-*` findings |
| Path canonicalization | Not in inspected code; source_path is a free string in schema — enforce at Python ingestion with resolved canonical paths, never bare filename self-exclusion | (ingestion-side duty; not in this plugin) |

## Test vectors (from the Kotlin unit tests — the plugin must match)

- GFE: 1200.00→1600.00 = PPDR_ELIGIBLE_OVER_400 (400.00); 1200→1599.99 = VARIANCE_UNDER_400_THRESHOLD (399.99); 1200→900 = AT_OR_BELOW_GFE (-300.00); 1200.005/1600.004 quantize HALF_UP to 1200.01/1600.00 (variance 399.99); negatives rejected; zero estimate still evaluates.
- Vague: null, "", spaces, n/a, NA, other, miscellaneous, pending, "other / n/a", brief (<8) are vague. Long specific reasons (incl. "NCCI PTP column 1/column 2 edit ... modifier 59") are not.
- Zero-payment: allowed 220 / paid 0 / no code (or blank code) flags; code CO-45, allowed 0, or paid > 0 do not.

## CA bind-mount script analysis (static only)

The analyzed fragment pattern: nsenter into zygote + children mount namespaces,
umount old bind (loop ≤400), bind-mount /system/etc/security/cacerts over
/apex/com.android.conscrypt/cacerts, count successes. Effective until reboot.
Watch for: unguarded `rm -rf "$VAR"`, unbind-before-bind windows, apps forked after
enumeration, no fingerprint check of the cert being system-trusted, downloads without
pinning, and missing `set -e`. `analyze_ca_script` flags these from text alone and
never runs the script.
