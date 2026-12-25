"""Chaquopy bridge shim delegating to the stdlib-only real-world audit engine."""

from __future__ import annotations

import importlib.util
from pathlib import Path

SCHEMA_VERSION = 1


def _load_engine():
    engine_path = Path(__file__).resolve().parent / "engine.py"
    spec = importlib.util.spec_from_file_location("keystone_pa_audit_engine", engine_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load engine from {engine_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


_engine = _load_engine()
evaluate_audit_json = _engine.evaluate_audit_json
load_real_world_parameters = _engine.load_real_world_parameters


def run_audit_json(request_json: str) -> str:
    """String-in/string-out Chaquopy entry point (no external dependencies)."""
    return evaluate_audit_json(request_json)


__all__ = ["run_audit_json", "load_real_world_parameters", "SCHEMA_VERSION"]
