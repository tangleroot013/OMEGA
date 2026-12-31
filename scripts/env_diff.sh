#!/usr/bin/env bash
set -euo pipefail

for var in SHELL VIRTUAL_ENV PYTHONPATH XDG_CONFIG_HOME XDG_CACHE_HOME STARSHIP_CONFIG; do
  printf '%-18s = %s\n' "$var" "${!var:-<unset>}"
done

printf '\nPATH entries:\n'
IFS=':' read -r -a path_parts <<< "${PATH:-}"
for p in "${path_parts[@]}"; do
  printf '  %s\n' "$p"
done
