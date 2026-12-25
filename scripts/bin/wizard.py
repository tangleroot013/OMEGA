#!/usr/bin/env python3
"""
wizard.py - Interactive Scaffolding Wizard for Waddler OS Pro (v0.3.0)
Provides a clean terminal console mode to configure and deploy projects interactively.
"""

import subprocess
import sys


def prompt_user(question: str, default: str) -> str:
    response = input(f"{question} [{default}]: ").strip()
    return response if response else default


def main():
    print("==========================================================")
    print("🦆 Waddler OS Pro - Interactive Scaffolding Wizard (v0.3.0)")
    print("==========================================================\n")

    # 1. Gather Project Configuration Interactively
    project_name = prompt_user("Enter project name", "my_omega_agent")

    print("\nSelect Project Template:")
    print("  [1] cli  - Command Line Interface & Utility Scripts")
    print("  [2] web  - FastAPI Asynchronous Microservice & API")
    print("  [3] lib  - Reusable Python Package / Library")

    template_choice = prompt_user("Choose template (1/2/3)", "1")
    template_map = {"1": "cli", "2": "web", "3": "lib"}
    template_type = template_map.get(template_choice, "cli")

    coverage_threshold = prompt_user("Enter pytest minimum coverage threshold (%)", "85")

    print("\nSelect Git Hook Protection Level:")
    print("  [1] standard - Anti-credential leak pre-commit hook")
    print("  [2] strict   - Anti-leak + syntax compilation + ignore sync drift guard")
    hook_choice = prompt_user("Choose security mode (1/2)", "2")

    print(f"\n[*] Summary of Configuration for '{project_name}':")
    print(f"    - Template: {template_type}")
    print(f"    - Coverage Goal: {coverage_threshold}%")
    print(f"    - Security Level: {'Strict' if hook_choice == '2' else 'Standard'}")

    confirm = prompt_user("\nProceed with atomic scaffolding? (Y/n)", "Y")
    if confirm.lower() != "y":
        print("[!] Scaffolding aborted by user.")
        sys.exit(0)

    # 2. Invoke underlying mkproj or hatch scaffold engine
    print(f"\n[*] Launching scaffolder for {project_name}...")
    cmd = f"mkproj {project_name}"
    res = subprocess.run(cmd, check=False, shell=True)

    if res.returncode == 0:
        print(f"\n[✔] Wizard successfully bootstrapped project '{project_name}'! Quack! 🦆✨")
    else:
        print("\n[✘] Scaffolding execution encountered an error.")
        sys.exit(1)


if __name__ == "__main__":
    main()
