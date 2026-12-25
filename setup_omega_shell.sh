#!/usr/bin/env bash
set -euo pipefail

OMEGA_DIR="${HOME}/omega"
ZSHRC="${HOME}/.zshrc"
MARKER="# >>> omega auto-cd >>>"

echo "[1/3] Checking ~/.zshrc and zsh-vi-mode ordering..."
touch "${ZSHRC}"

if grep -qF "${MARKER}" "${ZSHRC}"; then
  echo "[i] Auto-cd block already present in ${ZSHRC}."
else
  cat <<'ZSH_BLOCK' >> "${ZSHRC}"

# >>> omega auto-cd >>>
if [[ -o interactive && -d "${HOME}/omega" ]]; then
  if [[ "${PWD}" == "${HOME}" || "${PWD}" == "/home/tangleroot013" ]]; then
    cd "${HOME}/omega" || true
  fi
fi
# <<< omega auto-cd <<<
ZSH_BLOCK
  echo "[+] Added auto-cd rule for ~/omega to ${ZSHRC}."
fi

if grep -rn "zvm_" "${ZSHRC}" "${HOME}/.zshrc.local" "${HOME}/.config/zsh" 2>/dev/null; then
  echo "[!] Found zvm_* entries above. Ensure ZVM_* options are set BEFORE sourcing zsh-vi-mode, and source zsh-vi-mode BEFORE zsh-autosuggestions or zsh-syntax-highlighting."
else
  echo "[OK] No conflicting zvm_* entries found."
fi

echo "[2/3] Checking git status in ${OMEGA_DIR}..."
if [[ -d "${OMEGA_DIR}" ]]; then
  (
    cd "${OMEGA_DIR}"
    git status -sb
  )
else
  echo "[!] Directory ${OMEGA_DIR} does not exist yet."
  exit 1
fi

echo "[3/3] Running pytest safely in ${OMEGA_DIR}..."
(
  cd "${OMEGA_DIR}"
  if python3 -m pytest --version >/dev/null 2>&1; then
    PYTHONPATH="${OMEGA_DIR}/src:${OMEGA_DIR}" python3 -m pytest -v
  else
    echo "[!] pytest is not installed in this Python environment."
  fi
)
