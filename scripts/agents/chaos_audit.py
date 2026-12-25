#!/usr/bin/env python3
"""Single resilience & chaos audit script for OMEGA CLI."""

from __future__ import annotations

import io
import json
import os
import subprocess
import sys
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager, redirect_stderr, redirect_stdout
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = REPO_ROOT / "src"
for _p in (str(REPO_ROOT), str(SRC_DIR)):
    if _p not in sys.path:
        sys.path.insert(0, _p)


@contextmanager
def patched_env(updates: dict[str, str | None]) -> Iterator[None]:
    previous: dict[str, str | None] = {k: os.environ.get(k) for k in updates}
    try:
        for key, value in updates.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
        yield
    finally:
        for key, value in previous.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


@contextmanager
def patched_stdin(lines: list[str]) -> Iterator[None]:
    original_stdin = sys.stdin
    sys.stdin = io.StringIO("\n".join(lines) + "\n")
    try:
        yield
    finally:
        sys.stdin = original_stdin


@contextmanager
def temporary_readonly(target: Path, mode: int) -> Iterator[None]:
    original_mode = target.stat().st_mode & 0o777
    target.chmod(mode)
    try:
        yield
    finally:
        target.chmod(original_mode)


def create_symlink_loop(link_a: Path, link_b: Path) -> None:
    """Create a mutual two-link cycle: link_a -> link_b and link_b -> link_a."""
    if link_a.is_symlink() or link_a.exists():
        link_a.unlink()
    if link_b.is_symlink() or link_b.exists():
        link_b.unlink()
    os.symlink(link_b.name, link_a)
    os.symlink(link_a.name, link_b)


def run_cli(
    argv: list[str],
    env: dict[str, str | None],
    stdin_lines: list[str] | None = None,
) -> tuple[int, str, str]:
    import main as main_mod  # type: ignore[import-not-found]

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    exit_code = 0

    with patched_env(env):
        if stdin_lines is not None:
            with (
                patched_stdin(stdin_lines),
                redirect_stdout(stdout_buf),
                redirect_stderr(stderr_buf),
            ):
                try:
                    main_mod.main(argv)
                except SystemExit as exc:
                    exit_code = exc.code if isinstance(exc.code, int) else 1
        else:
            with redirect_stdout(stdout_buf), redirect_stderr(stderr_buf):
                try:
                    main_mod.main(argv)
                except SystemExit as exc:
                    exit_code = exc.code if isinstance(exc.code, int) else 1

    return exit_code, stdout_buf.getvalue(), stderr_buf.getvalue()


def main() -> int:
    failures: list[str] = []
    checks_passed = 0

    def record(name: str, ok: bool, detail: str = "") -> None:
        nonlocal checks_passed
        if ok:
            checks_passed += 1
            print(f"[PASS] {name}")
        else:
            msg = f"{name}: {detail}" if detail else name
            failures.append(msg)
            print(f"[FAIL] {msg}")

    with tempfile.TemporaryDirectory(prefix="omega-chaos-") as tmp:
        tmp_path = Path(tmp)
        cfg_dir = str(tmp_path / "xdg_config")
        base_env: dict[str, str | None] = {
            "XDG_CONFIG_HOME": cfg_dir,
            "NO_COLOR": "1",
        }

        # 1. Corrupt JSON profile recovery
        profile_path = tmp_path / "xdg_config" / "omega" / "profile.json"
        profile_path.parent.mkdir(parents=True, exist_ok=True)
        profile_path.write_text("{not-valid-json[[[", encoding="utf-8")
        code, out, err = run_cli(["profile", "show"], base_env)
        record(
            "corrupt_profile_json_handled_without_crash",
            code in (0, 1, 2) and ("\x1b[" not in out) and ("\x1b[" not in err),
            f"code={code} err={err!r}",
        )

        # 2. Unreachable inference endpoint in `omega check`
        code, out, err = run_cli(
            ["check", "--model", "ollama:llama3.2"],
            {**base_env, "OLLAMA_HOST": "http://127.0.0.1:59999"},
        )
        record(
            "unreachable_endpoint_no_ansi_leak",
            ("\x1b[" not in out) and ("\x1b[" not in err) and (len(out + err) > 0),
            f"code={code} out={out!r} err={err!r}",
        )

        # 3. Malformed /import payload in interactive chat
        bad_import = tmp_path / "corrupt_history.json"
        bad_import.write_text(json.dumps({"unexpected": "schema"}), encoding="utf-8")
        code, out, err = run_cli(
            ["chat", "--model", "ollama:llama3.2"],
            base_env,
            stdin_lines=[f"/import {bad_import}", "/exit"],
        )
        record(
            "malformed_import_survives_chat_session",
            code in (0, 1) and ("\x1b[" not in out) and ("\x1b[" not in err),
            f"code={code} err={err!r}",
        )

        # 4. Missing file path on /import
        missing_file = tmp_path / "does_not_exist.json"
        code, out, err = run_cli(
            ["chat", "--model", "ollama:llama3.2"],
            base_env,
            stdin_lines=[f"/import {missing_file}", "/exit"],
        )
        record(
            "missing_import_file_graceful",
            code in (0, 1) and ("\x1b[" not in out) and ("\x1b[" not in err),
            f"code={code} err={err!r}",
        )

        # 5. EOF (Ctrl-D) in chat instead of clean /exit
        code, out, err = run_cli(
            ["chat", "--model", "ollama:llama3.2"],
            base_env,
            stdin_lines=[],
        )
        record(
            "immediate_eof_exits_cleanly",
            code in (0, 1) and ("\x1b[" not in out) and ("\x1b[" not in err),
            f"code={code} err={err!r}",
        )

        # 6. Read-only config directory when creating a new config subdir
        locked_parent = tmp_path / "locked_xdg"
        locked_parent.mkdir(parents=True, exist_ok=True)
        with temporary_readonly(locked_parent, 0o555):
            code, out, err = run_cli(
                ["profile", "show"],
                {"XDG_CONFIG_HOME": str(locked_parent), "NO_COLOR": "1"},
            )
            record(
                "readonly_config_dir_no_unhandled_traceback",
                ("Traceback" not in out)
                and ("Traceback" not in err)
                and ("\x1b[" not in out)
                and ("\x1b[" not in err),
                f"code={code} err={err!r}",
            )

        # 7. Read-only profile.json file on profile write / update
        with temporary_readonly(profile_path, 0o444):
            code, out, err = run_cli(
                ["profile", "set", "--style", "concise"],
                base_env,
            )
            record(
                "readonly_profile_file_handled_cleanly",
                ("Traceback" not in out)
                and ("Traceback" not in err)
                and ("\x1b[" not in out)
                and ("\x1b[" not in err),
                f"code={code} err={err!r}",
            )

        # 8. Unwritable export destination directory on /export
        locked_export_dir = tmp_path / "locked_exports"
        locked_export_dir.mkdir(parents=True, exist_ok=True)
        locked_target = locked_export_dir / "out.md"
        with temporary_readonly(locked_export_dir, 0o555):
            code, out, err = run_cli(
                ["chat", "--model", "ollama:llama3.2"],
                base_env,
                stdin_lines=[f"/export {locked_target}", "/exit"],
            )
            record(
                "readonly_export_dir_no_traceback",
                ("Traceback" not in out)
                and ("Traceback" not in err)
                and ("\x1b[" not in out)
                and ("\x1b[" not in err),
                f"code={code} err={err!r}",
            )

        # 9. Symlink loop (ELOOP) on /export
        loop_dir = tmp_path / "symlink_loops"
        loop_dir.mkdir(parents=True, exist_ok=True)
        loop_a = loop_dir / "loop_a.md"
        loop_b = loop_dir / "loop_b.md"
        create_symlink_loop(loop_a, loop_b)
        code, out, err = run_cli(
            ["chat", "--model", "ollama:llama3.2"],
            base_env,
            stdin_lines=[f"/export {loop_a}", "/exit"],
        )
        record(
            "export_symlink_loop_no_traceback_or_ansi",
            code in (0, 1)
            and ("Traceback" not in out)
            and ("Traceback" not in err)
            and ("\x1b[" not in out)
            and ("\x1b[" not in err),
            f"code={code} out={out!r} err={err!r}",
        )

        # 10. Non-existent nested parent directories on /export
        nested_export = tmp_path / "new_parent_a" / "new_parent_b" / "session_export.md"
        code, out, err = run_cli(
            ["chat", "--model", "ollama:llama3.2"],
            base_env,
            stdin_lines=[f"/export {nested_export}", "/exit"],
        )
        record(
            "export_missing_parent_dirs_handled_cleanly",
            code in (0, 1)
            and ("Traceback" not in out)
            and ("Traceback" not in err)
            and ("\x1b[" not in out)
            and ("\x1b[" not in err),
            f"code={code} exists={nested_export.exists()} out={out!r} err={err!r}",
        )

    # 11. Static lint & unit test suite under isolated temp XDG_CONFIG_HOME
    sub_env = os.environ.copy()
    with tempfile.TemporaryDirectory(prefix="omega-pytest-cfg-") as pytest_cfg:
        sub_env["XDG_CONFIG_HOME"] = pytest_cfg
        lint_proc = subprocess.run(
            ["uv", "run", "ruff", "check", "."],
            check=False,
            cwd=REPO_ROOT,
            env=sub_env,
            capture_output=True,
            text=True,
        )
        record(
            "ruff_check_clean",
            lint_proc.returncode == 0,
            (lint_proc.stdout + lint_proc.stderr).strip(),
        )

        test_proc = subprocess.run(
            ["uv", "run", "pytest", "-q"],
            check=False,
            cwd=REPO_ROOT,
            env=sub_env,
            capture_output=True,
            text=True,
        )
        record(
            "pytest_suite_passes",
            test_proc.returncode == 0,
            (test_proc.stdout + test_proc.stderr).strip(),
        )

        # 11. Existing directory path passed to /export instead of a file
        existing_export_dir = tmp_path / "existing_export_dir"
        existing_export_dir.mkdir(parents=True, exist_ok=True)
        code, out, err = run_cli(
            ["chat", "--model", "ollama:llama3.2"],
            base_env,
            stdin_lines=[f"/export {existing_export_dir}", "/exit"],
        )
        record(
            "export_existing_directory_handled_cleanly",
            code in (0, 1)
            and existing_export_dir.is_dir()
            and ("Traceback" not in out)
            and ("Traceback" not in err)
            and ("\x1b[" not in out)
            and ("\x1b[" not in err),
            f"code={code} out={out!r} err={err!r}",
        )

    print(f"\nChaos Audit Summary: {checks_passed} passed, {len(failures)} failed.")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
