#!/usr/bin/env python3
"""snapshot_gen - Regenerate project_snapshot.md from repo tree and latest commit."""

import os
import pathlib
import subprocess

EXCLUDE_DIRS = {".git", ".venv", "__pycache__", ".pytest_cache", ".ruff_cache"}


def get_latest_commit() -> str:
    try:
        res = subprocess.run(
            ["git", "log", "-1", "--pretty=%h %s"],
            capture_output=True,
            text=True,
            check=True,
        )
        return res.stdout.strip()
    except (subprocess.SubprocessError, OSError):
        return "unknown"


def generate_tree(root: pathlib.Path) -> str:
    lines: list[str] = []
    for current_root, dirs, files in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d not in EXCLUDE_DIRS)
        rel = pathlib.Path(current_root).relative_to(root)
        depth = 0 if rel == pathlib.Path(".") else len(rel.parts)
        indent = "    " * depth
        folder_name = root.name if rel == pathlib.Path(".") else rel.name
        lines.append(f"{indent}{folder_name}/")
        for fname in sorted(files):
            lines.append(f"{indent}    {fname}")
    return "\n".join(lines)


def main() -> None:
    root = pathlib.Path.cwd()
    commit_info = get_latest_commit()
    tree_text = generate_tree(root)
    output = (
        "# OMEGA Project Snapshot\n\n"
        f"- **Latest Commit:** `{commit_info}`\n\n"
        "## Repository Tree\n\n"
        "```text\n"
        f"{tree_text}\n"
        "```\n"
    )
    out_path = root / "scripts" / "bin" / "project_snapshot.md"
    out_path.write_text(output, encoding="utf-8")
    print(f"[OK] Updated {out_path.relative_to(root)}")


if __name__ == "__main__":
    main()
