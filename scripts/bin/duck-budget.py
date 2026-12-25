#!/usr/bin/env python3
"""
duck-budget - Claude API Budget & Token Spending Monitor
Tracks token allocation, estimated cost, and quota thresholds.
"""

import os

from dotenv import load_dotenv

load_dotenv()

# Approximate pricing per 1M tokens (Claude 3.5 Sonnet standard rates example)
INPUT_COST_PER_M = 3.00  # $3.00 / 1M input tokens
OUTPUT_COST_PER_M = 15.00  # $15.00 / 1M output tokens


def main():
    print("==========================================================")
    print("🦆 Waddler OS Pro — AI Token Budget & Cost Monitor")
    print("==========================================================\n")

    # Simulate or read usage tracking from a local session log if present
    budget_limit = float(os.getenv("DUCK_BUDGET_LIMIT_USD", "10.00"))
    current_spent = float(os.getenv("DUCK_CURRENT_SPENT_USD", "1.45"))

    percent_used = (current_spent / budget_limit) * 100

    print(f"Budget Limit   : ${budget_limit:.2f}")
    print(f"Current Spent  : ${current_spent:.2f}")
    print(f"Quota Used     : {percent_used:.1f}%\n")

    if percent_used >= 85.0:
        print("[!] WARNING: Approaching budget ceiling! Consider leaning on local context caching.")
    else:
        print("[✔] Budget status is healthy. Spend profile well within limits.")


if __name__ == "__main__":
    main()
