#!/usr/bin/env python3
"""Sync data-pond/real-world and app/src/main/assets/real_world and write/verify REAL_WORLD.sha256.

Adapted for Keystone Health repo conventions:
- LC_ALL=C whole-line sorted manifest (sha256sum-compatible)
- no hardcoded Termux temp path
- symlink refusal + atomic writes
"""

from __future__ import annotations

import argparse
import contextlib
import hashlib
import hmac
import os
import re
import stat
import sys
import tempfile
from pathlib import Path

MANIFEST_NAME = "REAL_WORLD.sha256"
SHA256_LINE_RE = re.compile(r"^([0-9a-f]{64})  ([^\n]+)$")


def _ensure_private_dir(path: Path) -> None:
    if path.is_symlink():
        raise RuntimeError(f"Refusing symlink directory: {path}")
    path.mkdir(parents=True, exist_ok=True)
    os.chmod(path, 0o700)


def _atomic_write_bytes(target: Path, payload: bytes, mode: int = 0o600) -> None:
    if target.is_symlink():
        raise RuntimeError(f"Refusing to overwrite symlink: {target}")
    parent = target.parent
    _ensure_private_dir(parent)
    fd, tmp_name = tempfile.mkstemp(prefix=f".{target.name}.", suffix=".tmp", dir=str(parent))
    tmp_path = Path(tmp_name)
    try:
        os.fchmod(fd, mode)
        view = memoryview(payload)
        written = 0
        while written < len(payload):
            chunk = os.write(fd, view[written:])
            if chunk <= 0:
                raise OSError(f"Short write while staging {target}")
            written += chunk
        os.fsync(fd)
        os.close(fd)
        fd = -1
        os.replace(tmp_path, target)
        dir_fd = os.open(str(parent), os.O_RDONLY)
        try:
            os.fsync(dir_fd)
        finally:
            os.close(dir_fd)
    except Exception:
        if fd >= 0:
            with contextlib.suppress(OSError):
                os.close(fd)
        with contextlib.suppress(OSError):
            tmp_path.unlink(missing_ok=True)
        raise


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for block in iter(lambda: fh.read(65536), b""):
            h.update(block)
    return h.hexdigest()


def _collect_regular_files(directory: Path) -> dict[str, Path]:
    if not directory.is_dir() or directory.is_symlink():
        raise FileNotFoundError(f"Missing real-world directory: {directory}")
    files: dict[str, Path] = {}
    for entry in sorted(directory.iterdir(), key=lambda p: p.name.encode("utf-8")):
        if entry.name == MANIFEST_NAME:
            continue
        st = entry.lstat()
        if stat.S_ISLNK(st.st_mode):
            raise RuntimeError(f"Refusing symlink entry in {directory}: {entry.name}")
        if not stat.S_ISREG(st.st_mode):
            raise RuntimeError(f"Refusing non-regular entry in {directory}: {entry.name}")
        files[entry.name] = entry
    return files


def _build_manifest_bytes(directory: Path, names: list[str]) -> tuple[bytes, dict[str, str]]:
    # LC_ALL=C whole-line sort (matches repo convention and sha256sum -c --strict).
    entries = []
    digests: dict[str, str] = {}
    for name in names:
        digest = _sha256_file(directory / name)
        digests[name] = digest
        entries.append(f"{digest}  {name}\n".encode())
    entries.sort()
    return b"".join(entries), digests


def _parse_manifest(manifest_path: Path) -> tuple[list[str], dict[str, str], list[str]]:
    errors: list[str] = []
    if not manifest_path.is_file() or manifest_path.is_symlink():
        return [], {}, [f"Missing or non-regular manifest: {manifest_path}"]
    raw = manifest_path.read_bytes()
    if b"\r" in raw:
        errors.append(f"{manifest_path}: CRLF/CR line endings are not allowed")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        return [], {}, [f"{manifest_path}: not valid UTF-8: {exc}"]
    if text and not text.endswith("\n"):
        errors.append(f"{manifest_path}: missing trailing newline")
    lines = text.splitlines()
    names: list[str] = []
    entries: dict[str, str] = {}
    for idx, line in enumerate(lines, 1):
        match = SHA256_LINE_RE.match(line)
        if not match:
            errors.append(f"{manifest_path}:{idx}: malformed manifest entry")
            continue
        digest, name = match.group(1), match.group(2)
        if "/" in name or "\\" in name or name in {".", "..", MANIFEST_NAME}:
            errors.append(f"{manifest_path}:{idx}: disallowed manifest filename {name!r}")
            continue
        if name in entries:
            errors.append(f"{manifest_path}:{idx}: duplicate manifest filename {name!r}")
            continue
        names.append(name)
        entries[name] = digest
    if lines != sorted(lines):
        errors.append(f"{manifest_path}: entries are not LC_ALL=C whole-line sorted")
    return names, entries, errors


def _check_mirrors(source_dir: Path, asset_dir: Path) -> list[str]:
    errors: list[str] = []
    try:
        source_files = _collect_regular_files(source_dir)
    except (FileNotFoundError, RuntimeError) as exc:
        return [str(exc)]
    try:
        asset_files = _collect_regular_files(asset_dir)
    except (FileNotFoundError, RuntimeError) as exc:
        return [str(exc)]
    source_names = sorted(source_files.keys(), key=lambda s: s.encode("utf-8"))
    asset_names = sorted(asset_files.keys(), key=lambda s: s.encode("utf-8"))
    for n in [name for name in source_names if name not in asset_files]:
        errors.append(f"Missing asset mirror file: {asset_dir / n}")
    for n in [name for name in asset_names if name not in source_files]:
        errors.append(f"Stale asset mirror file: {asset_dir / n}")
    source_digests: dict[str, str] = {}
    for name in source_names:
        digest = _sha256_file(source_files[name])
        source_digests[name] = digest
        if name in asset_files:
            asset_digest = _sha256_file(asset_files[name])
            if not hmac.compare_digest(digest, asset_digest):
                errors.append(f"Content drift between {source_dir / name} and {asset_dir / name}")
    for label, mirror_dir in (("source", source_dir), ("asset", asset_dir)):
        manifest_path = mirror_dir / MANIFEST_NAME
        manifest_names, manifest_entries, parse_errors = _parse_manifest(manifest_path)
        errors.extend(parse_errors)
        if parse_errors:
            continue
        for n in source_names:
            if n not in manifest_entries:
                errors.append(f"{label} {MANIFEST_NAME}: missing entry for {n}")
        for n in manifest_entries:
            if n not in source_files:
                errors.append(f"{label} {MANIFEST_NAME}: stale entry for {n}")
                continue
            target_file = mirror_dir / n
            if not target_file.is_file():
                errors.append(f"{label} {MANIFEST_NAME}: target missing for {n}")
                continue
            actual_digest = _sha256_file(target_file)
            if not hmac.compare_digest(manifest_entries[n], actual_digest):
                errors.append(f"{label} {MANIFEST_NAME}: checksum mismatch for {n}")
            if not hmac.compare_digest(actual_digest, source_digests[n]):
                errors.append(f"{label} {MANIFEST_NAME}: disagrees with source digest for {n}")
    return errors


def _sync_trees(source_dir: Path, target_dir: Path) -> list[str]:
    source_files = _collect_regular_files(source_dir)
    _ensure_private_dir(target_dir)
    for entry in list(target_dir.iterdir()):
        if entry.name == MANIFEST_NAME:
            continue
        st = entry.lstat()
        if stat.S_ISLNK(st.st_mode):
            raise RuntimeError(f"Refusing symlink entry in {target_dir}: {entry.name}")
        if entry.name not in source_files and stat.S_ISREG(st.st_mode):
            entry.unlink()
    names = sorted(source_files.keys(), key=lambda s: s.encode("utf-8"))
    for name in names:
        src = source_files[name]
        dst = target_dir / name
        payload = src.read_bytes()
        _atomic_write_bytes(dst, payload, mode=0o600)
        os.chmod(src, 0o600)
    return names


def main(argv: list[str] | None = None) -> int:
    os.umask(0o077)
    parser = argparse.ArgumentParser(
        description="Sync real-world datasets and atomically regenerate or verify REAL_WORLD.sha256."
    )
    parser.add_argument("--repo-root", default=".", help="Repository root path (default: .)")
    parser.add_argument(
        "--source-dir",
        default="data-pond/real-world",
        help="Canonical source directory relative to repo-root",
    )
    parser.add_argument(
        "--asset-dir",
        default="app/src/main/assets/real_world",
        help="Android asset mirror directory relative to repo-root",
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify mirror parity and REAL_WORLD.sha256 without mutating disk",
    )
    args = parser.parse_args(argv)

    repo_root = Path(args.repo_root).resolve()
    source_dir = repo_root / args.source_dir
    asset_dir = repo_root / args.asset_dir

    if args.check:
        errors = _check_mirrors(source_dir, asset_dir)
        if errors:
            for err in errors:
                print(f"ERROR: {err}", file=sys.stderr)
            return 1
        print(f"OK: {MANIFEST_NAME} and mirrors match.")
        return 0

    names = _sync_trees(source_dir, asset_dir)
    source_manifest_bytes, source_digests = _build_manifest_bytes(source_dir, names)
    asset_manifest_bytes, asset_digests = _build_manifest_bytes(asset_dir, names)
    if source_manifest_bytes != asset_manifest_bytes or source_digests != asset_digests:
        raise RuntimeError("Manifest hash mismatch between source and asset mirrors after sync")
    _atomic_write_bytes(source_dir / MANIFEST_NAME, source_manifest_bytes, mode=0o600)
    _atomic_write_bytes(asset_dir / MANIFEST_NAME, asset_manifest_bytes, mode=0o600)
    print(f"Synced {len(names)} files and wrote {MANIFEST_NAME} in both mirrors.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
