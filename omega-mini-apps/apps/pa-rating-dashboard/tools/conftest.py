from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from audit_prevalence_runner import (
    AuditPipelineEnforcer,
    finalize_active_enforcer,
    get_active_enforcer,
)


def pytest_configure(config: Any) -> None:
    db_env = os.environ.get("AUDIT_PREVALENCE_DB", "").strip()
    db_path = Path(db_env) if db_env else None
    enforcer = get_active_enforcer(db_path=db_path)
    config._audit_prevalence_enforcer = enforcer  # type: ignore[attr-defined]


def pytest_fixture_setup(fixturedef: Any, request: Any) -> None:
    _ = (fixturedef, request)
    get_active_enforcer()


def pytest_runtest_setup(item: Any) -> None:
    _ = item
    get_active_enforcer()


def pytest_sessionfinish(session: Any, exitstatus: int) -> None:
    _ = (session, exitstatus)
    enforcer: AuditPipelineEnforcer | None = getattr(
        session.config, "_audit_prevalence_enforcer", None
    )
    if enforcer is not None:
        enforcer.render_prevalence_report()
    finalize_active_enforcer()
