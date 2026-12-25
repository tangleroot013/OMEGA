from __future__ import annotations

import hashlib
import hmac
import re
from pathlib import Path

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
MANIFEST_PATH = FIXTURES_DIR / "FIXTURES.sha256"
_LINE_RE = re.compile(r"^([0-9a-f]{64})  ([A-Za-z0-9._-]+)$")


def parse_manifest(manifest_path: Path) -> list[tuple[str, str]]:
    entries: list[tuple[str, str]] = []
    for raw_line in manifest_path.read_text(encoding="utf-8").splitlines():
        if not raw_line.strip():
            continue
        match = _LINE_RE.match(raw_line)
        if not match:
            raise ValueError(f"Malformed manifest line: {raw_line!r}")
        entries.append((match.group(1), match.group(2)))
    return entries


def sha256_file(path: Path) -> str:
    if path.is_symlink():
        raise ValueError(f"Refusing symlink fixture: {path}")
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def test_fixtures_manifest_matches_disk() -> None:
    entries = parse_manifest(MANIFEST_PATH)
    names = [name for _, name in entries]
    assert names == sorted(names), "Manifest must be LC_ALL=C sorted"

    disk_files = sorted(
        p.name
        for p in FIXTURES_DIR.iterdir()
        if p.name != MANIFEST_PATH.name and (p.is_file() or p.is_symlink())
    )
    assert names == disk_files, f"Manifest/disk mismatch: {names} vs {disk_files}"

    for expected_hex, name in entries:
        actual_hex = sha256_file(FIXTURES_DIR / name)
        assert hmac.compare_digest(actual_hex, expected_hex), f"SHA-256 mismatch for {name}"
