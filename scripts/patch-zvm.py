#!/usr/bin/env python3
"""Atomic patcher for zsh-vi-mode nounset compatibility."""

import shutil
from pathlib import Path

PLUGIN_PATH = Path.home() / ".zsh/plugins/zsh-vi-mode/zsh-vi-mode.plugin.zsh"


def patch_zvm() -> None:
    if not PLUGIN_PATH.exists():
        print(f"ℹ️ Plugin not found at {PLUGIN_PATH}; skipping patch.")
        return

    content = PLUGIN_PATH.read_text(encoding="utf-8")
    target = "local widget_cmd=$2"
    replacement = 'local widget_cmd="${2:-:}"'

    if replacement in content:
        print("✅ zsh-vi-mode already patched for nounset.")
        return

    if target not in content:
        print("⚠️ Expected pattern not found in zsh-vi-mode; manual check advised.")
        return

    backup_path = PLUGIN_PATH.with_suffix(".zsh.bak")
    shutil.copy2(PLUGIN_PATH, backup_path)
    PLUGIN_PATH.write_text(content.replace(target, replacement, 1), encoding="utf-8")
    print(f"✅ Patched {PLUGIN_PATH} (backup saved to {backup_path})")


if __name__ == "__main__":
    patch_zvm()
