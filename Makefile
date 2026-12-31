.PHONY: venv lint test check ci status fmt handover

VENV ?= .venv
PYTHON := $(VENV)/bin/python
RUFF := $(VENV)/bin/ruff
PYTEST := $(VENV)/bin/pytest

venv:
	python3 -m venv $(VENV)
	$(PYTHON) -m pip install --upgrade pip setuptools wheel
	$(PYTHON) -m pip install -e ".[dev]" pytest-asyncio

check:
	bash -n .devcontainer/postCreate.sh bin/omega-status bin/omega-dlq-dryrun bin/omega-dlq-inspect bin/omega-handover-check bin/omega-dlq-replay-yes bin/omega-quick-check

lint:
	$(RUFF) check .
	$(RUFF) format --check .

test:
	$(PYTEST) -v

ci: check lint test

status:
	./bin/omega-status

fmt:
	$(RUFF) format .
	$(RUFF) check .

handover:
	$(PYTHON) omega-scaffold/scripts/validate_handover.py omega-scaffold/examples/handover.json --schema omega-scaffold/schemas/handover.schema.json

.PHONY: quick-check doctor-crostini

quick-check:
	./scripts/quick_check.sh

doctor-crostini:
	./scripts/doctor_crostini.sh

.PHONY: clean-caches env-diff check-scripts

clean-caches:
	./scripts/clean_caches.sh

env-diff:
	./scripts/env_diff.sh

check-scripts:
	./scripts/check_scripts.sh

.PHONY: auto-verify prune-logs

auto-verify:
	./scripts/auto_verify.sh

prune-logs:
	./scripts/prune_logs.sh

.PHONY: gate

gate:
	./scripts/autonomous_gate.sh $(GATE_ARGS)

.PHONY: health-summary

health-summary:
	./scripts/repo_health_summary.sh

.PHONY: guarded-health

guarded-health:
	./scripts/run_guarded_json.sh repo_health_check 60 -- bash -c 'set -euo pipefail; ./scripts/check_scripts.sh; ./scripts/repo_health_summary.sh'

.PHONY: scaffold-strict

scaffold-strict:
	./scripts/run_guarded_json.sh scaffold_strict 120 -- ./scripts/scaffold_strict.sh
