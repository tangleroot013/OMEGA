import hashlib
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "sync_real_world_manifest.py"


def _sha256(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def _run(*args: str, cwd: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(SCRIPT), *args],
        cwd=str(cwd),
        text=True,
        capture_output=True,
        check=False,
    )


def _write_manifest(d: Path, names):
    lines = [f"{_sha256(d / n)}  {n}" for n in names]
    # intentionally allow caller to control order
    (d / "REAL_WORLD.sha256").write_text("\n".join(lines) + "\n", encoding="utf-8")


def test_check_passes_for_repo_mirrors() -> None:
    r = _run("--repo-root", str(ROOT), "--check", cwd=ROOT)
    assert r.returncode == 0, r.stdout + r.stderr
    assert "OK:" in r.stdout


def test_idempotent_write_and_check_in_temp_repo() -> None:
    with tempfile.TemporaryDirectory() as td:
        repo = Path(td)
        src = repo / "data-pond" / "real-world"
        dst = repo / "app/src/main/assets/real_world"
        src.mkdir(parents=True)
        dst.mkdir(parents=True)
        (src / "a.json").write_text('{"a":1}\n', encoding="utf-8")
        (src / "b.json").write_text('{"b":2}\n', encoding="utf-8")
        # initial sync writes manifests
        r1 = _run("--repo-root", str(repo), cwd=repo)
        assert r1.returncode == 0, r1.stdout + r1.stderr
        m1 = (src / "REAL_WORLD.sha256").read_bytes()
        m2 = (dst / "REAL_WORLD.sha256").read_bytes()
        assert m1 == m2
        # second write is identical
        r2 = _run("--repo-root", str(repo), cwd=repo)
        assert r2.returncode == 0, r2.stdout + r2.stderr
        assert (src / "REAL_WORLD.sha256").read_bytes() == m1
        # check passes
        r3 = _run("--repo-root", str(repo), "--check", cwd=repo)
        assert r3.returncode == 0, r3.stdout + r3.stderr


def test_check_detects_drift_and_unsorted_manifest() -> None:
    with tempfile.TemporaryDirectory() as td:
        repo = Path(td)
        src = repo / "data-pond" / "real-world"
        dst = repo / "app/src/main/assets/real_world"
        src.mkdir(parents=True)
        dst.mkdir(parents=True)
        (src / "b.json").write_text('{"b":2}\n', encoding="utf-8")
        (src / "a.json").write_text('{"a":1}\n', encoding="utf-8")
        r = _run("--repo-root", str(repo), cwd=repo)
        assert r.returncode == 0, r.stderr
        # drift content
        (dst / "a.json").write_text('{"a":999}\n', encoding="utf-8")
        bad = _run("--repo-root", str(repo), "--check", cwd=repo)
        assert bad.returncode != 0
        assert (
            "drift" in (bad.stderr + bad.stdout).lower()
            or "mismatch" in (bad.stderr + bad.stdout).lower()
        )
        # restore then break sort (non-whole-line sorted)
        (dst / "a.json").write_text((src / "a.json").read_text(encoding="utf-8"), encoding="utf-8")
        (src / "REAL_WORLD.sha256").write_text(
            "\n".join(
                reversed(
                    (src / "REAL_WORLD.sha256").read_text(encoding="utf-8").strip().splitlines()
                )
            )
            + "\n",
            encoding="utf-8",
        )
        bad2 = _run("--repo-root", str(repo), "--check", cwd=repo)
        assert bad2.returncode != 0
        assert "sorted" in (bad2.stderr + bad2.stdout).lower()


def test_rejects_symlink_entry() -> None:
    if not hasattr(os, "symlink"):
        return
    with tempfile.TemporaryDirectory() as td:
        repo = Path(td)
        src = repo / "data-pond" / "real-world"
        dst = repo / "app/src/main/assets/real_world"
        src.mkdir(parents=True)
        dst.mkdir(parents=True)
        (src / "a.json").write_text("{}", encoding="utf-8")
        target = repo / "outside.json"
        target.write_text("{}", encoding="utf-8")
        link = src / "link.json"
        try:
            link.symlink_to(target)
        except (OSError, NotImplementedError):
            return
        r = _run("--repo-root", str(repo), "--check", cwd=repo)
        assert r.returncode != 0
        assert "symlink" in (r.stderr + r.stdout).lower()


def test_check_detects_crlf_and_duplicate_manifest_entries() -> None:
    with tempfile.TemporaryDirectory() as td:
        repo = Path(td)
        src = repo / "data-pond" / "real-world"
        dst = repo / "app/src/main/assets/real_world"
        src.mkdir(parents=True)
        dst.mkdir(parents=True)
        (src / "a.json").write_text('{"a":1}\n', encoding="utf-8")
        (dst / "a.json").write_text('{"a":1}\n', encoding="utf-8")
        digest = _sha256(src / "a.json")
        good = f"{digest}  a.json\n"
        # CRLF
        (src / "REAL_WORLD.sha256").write_bytes(good.replace("\n", "\r\n").encode("utf-8"))
        (dst / "REAL_WORLD.sha256").write_text(good, encoding="utf-8")
        bad = _run("--repo-root", str(repo), "--check", cwd=repo)
        assert bad.returncode != 0
        assert (
            "crlf" in (bad.stderr + bad.stdout).lower()
            or "malformed" in (bad.stderr + bad.stdout).lower()
            or "newline" in (bad.stderr + bad.stdout).lower()
        )
        # duplicate entry
        dup = good + good
        (src / "REAL_WORLD.sha256").write_text(dup, encoding="utf-8")
        (dst / "REAL_WORLD.sha256").write_text(dup, encoding="utf-8")
        bad2 = _run("--repo-root", str(repo), "--check", cwd=repo)
        assert bad2.returncode != 0
        assert "duplicate" in (bad2.stderr + bad2.stdout).lower()
