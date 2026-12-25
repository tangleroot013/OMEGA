from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WORKFLOWS_DIR = ROOT / ".github" / "workflows"

_USES_RE = re.compile(r"^\s*-?\s*uses:\s*(.+?)\s*$")
_SHA_PIN_RE = re.compile(r"^[^@\s]+@[0-9a-f]{40}(?:\s+#.*)?$")


def _iter_workflow_files() -> list[Path]:
    if not WORKFLOWS_DIR.is_dir():
        return []
    files: list[Path] = []
    for pattern in ("*.yml", "*.yaml"):
        for path in WORKFLOWS_DIR.glob(pattern):
            if path.is_symlink():
                raise AssertionError(f"Refusing symlinked workflow: {path}")
            if path.is_file():
                files.append(path)
    return sorted(files)


def test_github_actions_uses_are_pinned_to_40_char_shas() -> None:
    violations: list[str] = []
    workflow_files = _iter_workflow_files()
    assert workflow_files, f"No workflow files found under {WORKFLOWS_DIR}"

    for workflow in workflow_files:
        rel = workflow.relative_to(ROOT)
        for lineno, raw_line in enumerate(
            workflow.read_text(encoding="utf-8").splitlines(), start=1
        ):
            match = _USES_RE.match(raw_line)
            if not match:
                continue
            spec = match.group(1).strip().strip("'\"")
            if spec.startswith(("./", "docker://")):
                continue
            if not _SHA_PIN_RE.match(spec):
                violations.append(f"{rel}:{lineno}: unpinned or non-SHA uses target: {spec!r}")

    assert not violations, "Workflow SHA pin violations:\n" + "\n".join(violations)
