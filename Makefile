.PHONY: venv lint test check ci status fmt

VENV ?= .venv
PYTHON := $(VENV)/bin/python
RUFF := $(VENV)/bin/ruff
PYTEST := $(VENV)/bin/pytest

venv:
	python3 -m venv $(VENV)
	$(PYTHON) -m pip install --upgrade pip setuptools wheel
	$(PYTHON) -m pip install -e ".[dev]" pytest-asyncio

check:
	bash -n .devcontainer/postCreate.sh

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
