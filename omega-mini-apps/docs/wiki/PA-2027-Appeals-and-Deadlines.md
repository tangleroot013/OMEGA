# PA 2027 Appeals and Deadlines

Primary implementation: `scripts/pa_appeal_deadlines.py`  
Tests: `test_pa_appeal_deadlines.py`

## What the calculator enforces

- **Clock basis**: `NOTICE_DATE`, `FINAL_DETERMINATION_DATE`, or `RECEIPT_DATE_PRESUMED_5D` (5-day mailing presumption; 42 CFR § 405.942 logic). Missing/invalid receipt offset => `MISSING_RECEIPT_OFFSET` (ERROR). Actual receipt override without evidence ref => `UNSUBSTANTIATED_REBUTTAL` (WARN).
- **Unknown inputs**: unknown `clock_basis` => `UNKNOWN_CLOCK_BASIS` (ERROR); unknown `program` => `UNKNOWN_PROGRAM` (ERROR); unknown `action_type` => `UNKNOWN_ACTION_TYPE` (ERROR).
- **MA/CHIP routing guard**: MA/CHIP cannot be routed to PID commercial external review (`INVALID_PID_ROUTING`).
- **Medicare AIC 2027**: ALJ level 3 requires >= $200; Federal Court level 5 requires >= $1,960 before 2027-01-01 and >= $2,000 on/after 2027-01-01 (anchor-date cutover). Below threshold => `MEDICARE_AIC_BELOW_THRESHOLD` (ERROR).
- **Pennie**: eligibility appeal 90-day window from final determination (fallback to notice date when omitted); PID external review 4-month window; IRO clocks.

## Run

```sh
python3 -m unittest test_pa_appeal_deadlines.py -v
python3 scripts/pa_appeal_deadlines.py --self-test
```

## 2027 snapshot validation

```sh
python3 scripts/validate_pa_health_snapshots.py
```

Validator checks primary-source allowlist, hold-harmless date ordering, 180-day freshness, program guardrails, clock consistency, Medicare AIC, unique IDs, and atomic canonical JSON writes.

## Primary authorities (see data pond for APA + PDFs)

- 42 CFR § 405.942 (time/mail presumption) — `PS-015`
- 42 CFR § 435.916 (Medicaid/CHIP appeals) — `PS-009`
- 55 Pa. Code § 275 (MA appeal/hearing) — `PS-027`
- 45 CFR § 155.520 (Pennie/Exchange appeals) — `PS-010`
- 45 CFR § 147.136 / 40 P.S. § 991.2164e (external review / PA Act 146) — `PS-012`/`PS-028`
- CMS AIC amounts (2027) — `PS-052` (see primary_sources.json)
