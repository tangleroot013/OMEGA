# ==============================================================================
# 20-functions.zsh — OMEGA Nounset-Safe Functions
# ==============================================================================

_auto_activate_venv() {
  if [[ -n "${VIRTUAL_ENV:-}" ]]; then
    if [[ "$PWD" != "$(dirname "${VIRTUAL_ENV}")"* ]]; then
      typeset -f deactivate >/dev/null 2>&1 && deactivate
    fi
  fi
  if [[ -z "${VIRTUAL_ENV:-}" && -d ".venv" && -r ".venv/bin/activate" ]]; then
    source ".venv/bin/activate"
  fi
}

if (( ${chpwd_functions[(Ie)_auto_activate_venv]} == 0 )); then
  chpwd_functions+=(_auto_activate_venv)
fi

mkcd() {
  mkdir -p "${1:?Directory name required}" && cd "$1"
}

benchmark() {
  local start_time end_time elapsed
  start_time=$(date +%s.%N)
  print -r -- "➔ Starting Execution Matrix via Zsh Engine..."
  "$@"
  end_time=$(date +%s.%N)
  elapsed=$(python3 -c "print(f'{${end_time} - ${start_time}:.3f}')")
  print -r -- "➔ Matrix Execution: ${elapsed}s"
}

fkill() {
  local pid
  if [[ "${UID:-1000}" -ne 0 ]]; then
    pid=$(ps -f -u "${USER:-$(whoami)}" | sed 1d | fzf -m --ansi --layout=reverse | awk '{print $2}')
  else
    pid=$(ps -ef | sed 1d | fzf -m --ansi --layout=reverse | awk '{print $2}')
  fi
  [[ -n "${pid:-}" ]] && print -r -- "$pid" | xargs kill -"${1:-9}"
}

fif() {
  command -v rg >/dev/null 2>&1 || { print -u2 "❌ ripgrep (rg) not installed."; return 1; }
  local query="${1:?Search pattern required}"
  local file
  file=$(rg --files-with-matches --no-messages "$query" | fzf --preview "rg --ignore-case --pretty --context 10 '$query' {}")
  [[ -n "${file:-}" ]] && "${EDITOR:-nano}" "$file"
}

ez_venv() {
  local venv_dir="${1:-.venv}"
  if [[ -f "$venv_dir/bin/activate" ]]; then
    source "$venv_dir/bin/activate"
    printf '[✔] Activated %s\n' "$venv_dir"
    return 0
  fi
  if command -v python3 >/dev/null 2>&1; then
    python3 -m venv "$venv_dir" && source "$venv_dir/bin/activate"
    printf '[✔] Created and activated %s\n' "$venv_dir"
    return 0
  fi
  print -u2 "ez_venv: python3 not available"
  return 1
}

ez_find_repo() {
  local search_root="${1:-$HOME}"
  find "$search_root" -maxdepth 3 -name ".git" -type d 2>/dev/null | sed 's#/.git$##' | sort
}

ez_clean_tmp() {
  rm -f "$HOME"/*.tmp.* "$HOME"/*.bak.* 2>/dev/null || true
  printf '[✔] Cleaned temporary and backup files in $HOME.\n'
}

ez_commit() {
  git -c commit.gpgsign=false commit "$@"
}

cpath() {
  local target="${1:-$PWD}"
  printf 'Path: %s\n' "$target"
  if [[ "$target" == /mnt/chromeos/* ]]; then
    printf 'Storage: ChromeOS FUSE mount (/mnt/chromeos) — prefer Linux container paths for heavy builds.\n'
  else
    printf 'Storage: Linux container filesystem — optimal for Git, builds, and virtualenvs.\n'
  fi
}

cports() {
  ss -tulnp 2>/dev/null || netstat -tulnp 2>/dev/null || print -u2 "No socket inspection tool available."
}

omega_help() {
  cat <<'HELPEOF'
OMEGA & ez_penguin Command Reference:
  omega-diag [--json]  Fast parallel health, DNS, disk & PATH check (<5s budget)
  duck-opsec           Audit sensitive permissions (0600), world-writable files & Git secrets
  login-test           Verify .zshrc syntax (-n) and zero-warning login startup (-lic)
  git-sanitize         Scrub secret files from Git history after creating a local backup branch
  crostini-tune        Mask unsupported systemd-binfmt & prune caches
  venv-mgr             Create, install, and export Python virtualenvs
  ez_venv [dir]        Create/activate local Python virtualenv
  ez_find_repo [dir]   Discover Git repositories up to depth 3
  ez_clean_tmp         Remove *.tmp.* and *.bak.* files in $HOME
  ez_commit ...        Non-interactive commit helper (commit.gpgsign=false)
  cpath [dir]          Inspect path performance tier (Linux vs /mnt/chromeos)
  cports               List listening TCP/UDP sockets
HELPEOF
}
