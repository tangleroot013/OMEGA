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
