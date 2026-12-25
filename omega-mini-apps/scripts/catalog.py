#!/usr/bin/env python3
"""Generate catalog.json: inventory of every app/plugin with per-file SHA-256.

Usage: python3 scripts/catalog.py [--check]
  (default) rewrites catalog.json
  --check    exits 1 if catalog.json is stale
"""

import hashlib
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
KINDS = ("apps", "plugins")
SKIP_DIRS = {".git", "__pycache__", "node_modules"}


def iter_files(pkg_dir):
    for p in sorted(pkg_dir.rglob("*")):
        if any(part in SKIP_DIRS for part in p.relative_to(pkg_dir).parts):
            continue
        if p.is_file():
            yield p


def build_catalog():
    packages = []
    for kind in KINDS:
        base = ROOT / kind
        if not base.exists():
            continue
        for pkg_dir in sorted(d for d in base.iterdir() if d.is_dir()):
            manifest_path = pkg_dir / "manifest.json"
            if not manifest_path.exists():
                continue
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            files = []
            for f in iter_files(pkg_dir):
                data = f.read_bytes()
                files.append(
                    {
                        "path": str(f.relative_to(pkg_dir)),
                        "sha256": hashlib.sha256(data).hexdigest(),
                        "size": len(data),
                    }
                )
            packages.append(
                {
                    "kind": kind[:-1],  # "app" | "plugin"
                    "folder": pkg_dir.name,
                    "id": manifest.get("id"),
                    "name": manifest.get("name"),
                    "version": manifest.get("version"),
                    "description": manifest.get("description", ""),
                    "permissions": manifest.get("permissions", []),
                    "tools": [
                        t.get("name") for t in manifest.get("mcp_tools", []) if isinstance(t, dict)
                    ],
                    "files": files,
                }
            )
    packages.sort(key=lambda p: (p["kind"], p["folder"]))
    return {"generated_from": "scripts/catalog.py", "packages": packages}


def main():
    catalog = build_catalog()
    out = ROOT / "catalog.json"
    text = json.dumps(catalog, indent=2) + "\n"
    if "--check" in sys.argv:
        current = out.read_text(encoding="utf-8") if out.exists() else ""
        if current != text:
            print("catalog.json is stale — run: python3 scripts/catalog.py", file=sys.stderr)
            return 1
        print(f"catalog.json is fresh ({len(catalog['packages'])} packages)")
        return 0
    out.write_text(text, encoding="utf-8")
    print(f"wrote {out} ({len(catalog['packages'])} packages)")
    for p in catalog["packages"]:
        print(f"  {p['kind']}/{p['folder']}: {p['id']} v{p['version']} ({len(p['files'])} files)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
