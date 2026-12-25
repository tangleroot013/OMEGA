from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import pytest


def _load_optional_script(path: Path, name: str):
    if not path.is_file():
        pytest.skip(f"Optional script not found: {path}")
    spec = spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        pytest.skip(f"Unable to load spec for: {path}")
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_omega_diag_module_optional():
    mod = _load_optional_script(Path("bin/omega-diag"), "omega_diag")
    assert mod is not None
