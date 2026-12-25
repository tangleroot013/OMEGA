.PHONY: test validate-single validate-sample validate-all cache-wheels install-offline clean

VENV_PY := $(CURDIR)/.venv/bin/python
DEFAULT_PY := $(if $(wildcard $(VENV_PY)),$(VENV_PY),python3)
PYTHON ?= $(DEFAULT_PY)
PIP ?= $(PYTHON) -m pip
WHEELHOUSE ?= .wheelhouse

test:
	$(PYTHON) -m pytest -q

validate-single:
	$(PYTHON) scripts/validate_handover.py \
		--path handover.json \
		--schema schemas/handover-schema.json \
		--fail-on-warnings

validate-sample:
	$(PYTHON) scripts/validate_handover.py \
		--path examples/sample-handover.json \
		--schema schemas/handover-schema.json \
		--fail-on-warnings

validate-all:
	$(PYTHON) scripts/validate_handover.py \
		--path "**/handover.json" \
		--schema schemas/handover-schema.json \
		--all-repos \
		--fail-on-warnings

cache-wheels:
	mkdir -p "$(WHEELHOUSE)"
	$(PIP) download --dest "$(WHEELHOUSE)" -r requirements.txt

install-offline:
	$(PIP) install --no-index --find-links="$(WHEELHOUSE)" -r requirements.txt

clean:
	rm -rf .pytest_cache __pycache__
