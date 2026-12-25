#!/usr/bin/env python3
"""
duck-clean - Automated Workspace Context Cleaner
Purges orphaned build artifacts, pycache, and temporary files.
"""

import pathlib

TARGET_PATTERNS = [
    "**/__pycache__",
    "**/*.pyc",
    "**/.pytest_cache",
    "**/.DS_Store",
    "**/dist",
    "**/build",
    "**/*.egg-info",
]


def main():
    root = pathlib.Path.cwd()
    print(f"[*] Sweeping workspace artifacts in {root}...\n")

    removed_count = 0
    for pattern in TARGET_PATTERNS:
        for path in root.glob(pattern):
            try:
                if path.is_dir():
                    for sub in path.rglob("*"):
                        if sub.is_file():
                            sub.unlink()
                    path.rmdir()
                elif path.is_file():
                    path.unlink()
                print(f"[✔] Purged: {path.relative_to(root)}")
                removed_count += 1
            except (OSError, PermissionError) as e:
                print(f"[✘] Failed to remove {path.name}: {e}")

    print(
        f"\n[✔] Cleanup complete. Removed {removed_count} orphaned items. "
        "Context is pristine! Quack! 🦆✨"
    )


if __name__ == "__main__":
    main()
