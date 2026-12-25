# Green Tests, Poisoned Baselines

## Why a passing suite proves almost nothing about audit integrity — and
## the loud-ledger pattern that catches what assertions miss

> *PUBLIC AUDIT ALERT: DATA POISONING, DARK PATTERNS & REDOS DETECTION
> ACTIVE — NON-ANOMALIES AND TRAPS ARE LOGGED LOUDLY AND TRACKED BY
> INSURER, DATE, MEDICAL CODE, AND REDOS/CARC PREVALENCE.*

That banner is not decoration. It is the entire argument of this essay,
compressed into one line, placed where no visitor can miss it: **the
numbers on an audit dashboard are only as honest as the traps that were
loudly counted on the way in.**

---

## 1. The contrarian take

Everyone treats a green test suite — especially a *large* one — as proof
of audit integrity. It is not. A test suite proves that your code does
what you already thought to assert, on fixtures you already thought to
imagine. It says nothing about what happens when the data itself is
adversarial: extreme synthetic charges that stretch your statistics
until real anomalies hide inside the widened fence, denial reasons like
`"OTHER"` that satisfy a "reason exists" check while saying nothing,
and zero-dollar payments with no denial code at all, leaving claims in a
perpetual limbo where no timeline counter ever fires.

All three can happen while every assertion stays green. The suite is
testing the *happy path with better manners*. Production billing data
does not have manners.

The fix is not more assertions. It is a different epistemology:
**every trap — detected or merely suspicious — emits a loud, structured
alert at the moment it fires, and upserts into a prevalence ledger keyed
by insurer, service date, medical code, and CARC code.** You stop asking
"did the tests pass?" and start asking "what did the data try to do,
how often, and where does it cluster?"

## 2. The silent failures (a short, true story)

This pattern was not derived in the abstract. It fell out of building a
real audit pipeline — a Pennsylvania ACA dashboard with a Python
ingestion harness and a claim-level dark-pattern guard — where three
quiet failures taught the lesson:

**The blob.** A legitimate-looking claim carried a narrative field of
20,000 open-parenthesis characters — the kind of deeply nested delimiter
soup that hangs a backtracking regex worker forever. Nothing crashed.
Nothing logged. On an unguarded pipeline, the worker just… stops, and
the batch silently never finishes. The fix was not a better regex; it
was a *linear-time* scanner with length and wall-clock budgets, so the
blob trips a guard in milliseconds and leaves a `REDOS_BACKTRACK_GUARD`
row behind instead of a hung process.

**The placeholder.** A claim with `allowed = $180`, `paid = $0`, denial
reason `"OTHER"`, and a CARC code attached sailed through a naive
"denial reason present" check. It took a rule the original guard did
*not* have — flag zero-payment when the rationale is vague *despite* a
CARC code — for the suite's own test to surface the hole: the test
expected at least two loud hits (zero-payment + vague rationale) and the
code emitted one. The test was right; the guard was too polite.

**The silent fallback.** The dashboard's live-data loader, when a seed
file was missing, quietly kept sample data on screen. Reasonable UX —
until you realize visitors were reading sample benchmarks believing them
real. The fix was not to remove the fallback; it was to make the data
mode *visible* (`SAMPLE` vs `LIVE_INGESTED` in the scope line and on
`document.documentElement.dataset`) so a fallback is a labeled state,
never a silent substitution. A replay of the same claim then produced
the fourth lesson for free: re-running the identical record must fire a
`REPLAY_DUPLICATE_PAYLOAD` trap from its canonical SHA-256 hash, or
batch re-uploads double-count risk scores forever.

In each case the failure mode was identical: **the system behaved
reasonably, quietly, and wrong.** Loudness is the corrective.

## 3. The evidence: prevalence, not vibes

Run the guard over a three-record adversarial batch — one masking claim
submitted twice, one oversized-narrative claim, against a peer baseline
of $150–$162 — and the ledger reports:

| Insurer | Date | Code | CARC | Pattern | Hits | ReDoS | CARC hits |
|---|---|---|---|---|---|---|---|
| Keystone Shield Health | 2026-04-15 | 99214 | CARC-50 | ZERO_PAYMENT / PA_ZERO_PAYMENT_UNCLASSIFIED | 2 | 0 | 2 |
| Keystone Shield Health | 2026-04-15 | 99214 | CARC-50 | CARC_MASKING / VAGUE_DENIAL_RATIONALE | 2 | 0 | 2 |
| Keystone Shield Health | 2026-04-15 | 99214 | CARC-50 | OUTLIER_FLOOD / CONSENSUS_OUTLIER_FLAG | 2 | 0 | 2 |
| Keystone Shield Health | 2026-04-15 | 99214 | CARC-50 | REPLAY_DUP / REPLAY_DUPLICATE_PAYLOAD | 1 | 0 | 1 |
| Penn Valley Insurers | 2026-05-02 | 27447 | CARC-96 | CARC_MASKING / VAGUE_DENIAL_RATIONALE | 1 | 0 | 1 |
| Penn Valley Insurers | 2026-05-02 | 27447 | CARC-96 | REDOS / REDOS_BACKTRACK_GUARD | 1 | 1 | 1 |
| Penn Valley Insurers | 2026-05-02 | 27447 | CARC-96 | OUTLIER_FLOOD / CONSENSUS_OUTLIER_FLAG | 1 | 0 | 1 |

**Totals: 10 hits · 1 ReDoS guard hit · 10 CARC hits · 7 buckets** —
with alert count exactly equal to prevalence hit count (the gate asserts
parity; any divergence is itself a failure). Read that table the way an
auditor would: the masking is not random. It clusters on one insurer,
one date, one code, one CARC — and the replay row proves the batch was
submitted twice. A single blended "anomaly rate" would have hidden all
of that. The bucket *is* the story.

## 4. The playbook (one afternoon, stdlib only)

**Step 1 — Guard every claim, log every trap.**
`dark_pattern_guard.py` (zero dependencies): canonical SHA-256 record
hash for replay detection; monetary-order integrity
(`paid ≤ allowed ≤ billed`, non-negative); zero-payment limbo rule;
vague-rationale blacklist (`OTHER`, `N/A`, `MISC`, `UNKNOWN`… plus a
≤5-character floor); linear-time narrative scan with a 16,384-char
budget; temporal rule-window checks; and multi-method outlier consensus
(MAD modified-z > 3.5 **and** Tukey IQR fence **and** P95 × 2.5 — at
least 2 of 3 must agree, so flooding a baseline with synthetic extremes
cannot manufacture or mask a flag on any single statistic).

**Step 2 — Wire it into the test runner, not beside it.**
`audit_prevalence_runner.py` attaches one shared ledger to both
unittest and pytest (`conftest.py` hooks: `pytest_configure`,
`pytest_runtest_setup`, `pytest_sessionfinish`), prints
`[LOUD_PREVALENCE_SUMMARY]` at the end, and asserts alert/prevalence
parity plus required tables before returning success. A trap that fires
without logging now *fails the suite* — the gate is the logging.

**Step 3 — Put the banner where the money is.**
`dark_pattern_prevalence_view.js` exports pure helpers
(`summarizePrevalenceRows`, `filterPrevalenceRows`) and an idempotent
`mountDarkPatternPrevalenceUI` renderer: all-caps public banner (role
`region`, `aria-live` polite), KPI cards (total hits, ReDoS hits, CARC
hits, affected insurers), filters by insurer/date/code/CARC/pattern, and
the prevalence table — all HTML-escaped, zero dependencies. Verified by
a DOM-stub harness (`verify_dark_pattern_ui.mjs`, also wrapped as a
Python unittest): banner text, counters 6/3/5/2, every filter axis,
reset, and live-update to 10/7/9/3.

**Step 4 — Make drift impossible to commit quietly.**
`run_termux_gate.sh` (`umask 077`, 0700 dirs/scripts, 0600 files,
symlink refusal, atomic mkstemp+fsync+replace writes) runs AST
stdlib-purity checks, secret-pattern scans, the full Python suite, the
DOM harness, and generates/verifies `MANIFEST.sha256` (LC_ALL=C order).
Installed as `.git/hooks/pre-commit` (gate + stage manifest) and
`.git/hooks/pre-push` (clean-tree check, strict manifest verify, gate
re-run, protected-branch guard). The gate dogfoods itself: the commits
that added it passed through it.

Result on this machine: an 11-test tool suite (ingest, guard, feed, DOM
wrapper) green under both unittest and pytest, a 254-file manifest
verified before and after execution, and a dashboard whose public
counters move only when the ledger moves.

## 5. Why the banner comes first

Most audit dashboards open with charts. Charts imply the input data was
well-behaved. In billing data it rarely is: baselines get poisoned,
rationales get masked, batches get replayed, narratives arrive
engineered to hang your parser, and rules expire underneath historical
claims. An all-caps warning *before the first dollar figure*, backed by
a filterable prevalence table keyed to insurer/date/code, tells the
visitor the only thing that matters: **this system distrusts its own
inputs, out loud, in public, with receipts.**

Green tests are necessary. They are not sufficient. Loud prevalence is
the difference between an audit that passes and an audit that can prove
what it caught.

---

*Stack: Python 3 stdlib (sqlite3 ledger, Decimal money math, SHA-256
canonical hashing) · zero-dependency JS view module · bash gate with
atomic writes. Companion code: `dark_pattern_guard.py`,
`audit_prevalence_runner.py`, `prevalence_ui_feed.py`,
`dark_pattern_prevalence_view.js`, `run_termux_gate.sh`.*
