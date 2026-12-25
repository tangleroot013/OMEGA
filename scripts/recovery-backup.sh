#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="$HOME/recovery-backup/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

DOTFILES=(
  "$HOME/.zshrc"
  "$HOME/.zshrc.local"
  "$HOME/.env"
  "$HOME/.gitconfig"
  "$HOME/.git-credentials"
)

for file in "${DOTFILES[@]}"; do
  if [[ -f "$file" ]]; then
    cp -a "$file" "$BACKUP_DIR/"
  fi
done

chmod 700 "$HOME/recovery-backup" "$BACKUP_DIR"
find "$BACKUP_DIR" -type f -exec chmod 600 {} +

echo "✅ Dotfile recovery backup secured at: $BACKUP_DIR"
find "$BACKUP_DIR" -maxdepth 1 -type f -printf '   %M %s bytes %f\n'
