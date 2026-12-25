#!/usr/bin/env python3
"""Validate every app/plugin in the repo. Exit 1 on any error.

Checks: manifest JSON + id shape, entry/icon files, PNG icon squareness/size,
JS syntax (node --check on .mjs copies), no external script/style URLs in
index.html (anchors are fine), and catalog.json freshness.
"""

import json
import pathlib
import re
import shutil
import struct
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from catalog import build_catalog  # noqa: E402

ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$")
errors = []
warnings = []


def png_size(path):
    data = path.read_bytes()[:24]
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", data[16:24])


def check_js(path, tmpdir):
    if shutil.which("node") is None:
        warnings.append(f"{path}: node not found, skipped JS syntax check")
        return
    dest = tmpdir / (
        path.name.replace(".js", "") + "-" + str(abs(hash(str(path))) % 99999) + ".mjs"
    )
    shutil.copy2(path, dest)
    r = subprocess.run(["node", "--check", str(dest)], capture_output=True, text=True)
    if r.returncode != 0:
        errors.append(f"{path}: JS syntax error:\n{r.stderr.strip()[:400]}")


def main():
    tmpdir = pathlib.Path(tempfile.mkdtemp(prefix="validate-"))
    packages = []
    for kind in ("apps", "plugins"):
        base = ROOT / kind
        if base.exists():
            packages += [(kind, d) for d in sorted(base.iterdir()) if d.is_dir()]
    if not packages:
        print("No packages found under apps/ or plugins/", file=sys.stderr)
        return 1

    for kind, pkg_dir in packages:
        label = f"{kind}/{pkg_dir.name}"
        mp = pkg_dir / "manifest.json"
        if not mp.exists():
            errors.append(f"{label}: missing manifest.json")
            continue
        try:
            m = json.loads(mp.read_text(encoding="utf-8"))
        except Exception as e:
            errors.append(f"{label}: manifest.json invalid JSON: {e}")
            continue
        pid = m.get("id") or ""
        if not ID_RE.match(pid):
            errors.append(f"{label}: bad id {pid!r}")
        if kind == "apps":
            entry = pkg_dir / (m.get("entry") or "index.html")
            if not entry.exists():
                errors.append(f"{label}: entry file missing: {entry.name}")
            html = entry.read_text(encoding="utf-8", errors="ignore") if entry.exists() else ""
            for mm in re.finditer(r'<(?:script|link)[^>]+(?:src|href)="(https?://[^"]+)"', html):
                errors.append(
                    f"{label}: external script/style ref (offline rule): {mm.group(1)[:80]}"
                )
        # icon: PNG must be square >=192; SVG accepted for plugins
        icon = m.get("icon") or ""
        if icon:
            ip = pkg_dir / icon
            if not ip.exists():
                errors.append(f"{label}: icon missing: {icon}")
            elif ip.suffix.lower() == ".png":
                size = png_size(ip)
                if not size:
                    errors.append(f"{label}: icon is not a readable PNG")
                elif size[0] != size[1] or size[0] < 192:
                    errors.append(f"{label}: icon must be square >=192px, got {size[0]}x{size[1]}")
        else:
            warnings.append(f"{label}: no icon declared")
        for js in sorted(pkg_dir.rglob("*.js")):
            if ".git" in js.parts:
                continue
            check_js(js, tmpdir)

    # catalog freshness
    expected = json.dumps(build_catalog(), indent=2) + "\n"
    current_path = ROOT / "catalog.json"
    current = current_path.read_text(encoding="utf-8") if current_path.exists() else ""
    if current != expected:
        errors.append("catalog.json is stale — run: python3 scripts/catalog.py")

    for w in warnings:
        print(f"WARN  {w}")
    for e in errors:
        print(f"ERROR {e}")
    print(f"checked {len(packages)} packages: {len(errors)} error(s), {len(warnings)} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
