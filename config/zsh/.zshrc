# ==============================================================================
# .zshrc — OMEGA Chromebook Crostini Power-User Shell (nounset-zero-warnings)
# ==============================================================================

# 1. Nounset Guards & Strict Parameter Checking
[[ -r "$HOME/.config/zsh/00-nounset-guards.zsh" ]] && source "$HOME/.config/zsh/00-nounset-guards.zsh"
setopt NO_UNSET

# 2. Environment & XDG Base Directories
export EDITOR="${EDITOR:-nvim}"
export VISUAL="${VISUAL:-nvim}"
export PAGER="${PAGER:-less}"
export LESS="-R --use-color"
export LANG="${LANG:-en_US.UTF-8}"
export TERM="${TERM:-xterm-256color}"

export XDG_CONFIG_HOME="$HOME/.config"
export XDG_DATA_HOME="$HOME/.local/share"
export XDG_CACHE_HOME="$HOME/.cache"
export BUN_INSTALL="$HOME/.bun"
export NPM_PACKAGES="$HOME/.npm-packages"

# Deduplicate PATH entries while preserving precedence
typeset -U path PATH
path=(
  "$HOME/.local/bin"
  "$HOME/bin"
  "$HOME/omega/bin"
  "$BUN_INSTALL/bin"
  "$NPM_PACKAGES/bin"
  "$HOME/.npm-global/bin"
  $path
)
export PATH
export NODE_PATH="$NPM_PACKAGES/lib/node_modules${NODE_PATH:+:$NODE_PATH}"

# 3. History & Interactive Safety (Disable ! bang history expansion)
HISTSIZE=100000
SAVEHIST=100000
HISTFILE="$HOME/.zsh_history"

setopt APPEND_HISTORY SHARE_HISTORY HIST_IGNORE_ALL_DUPS HIST_REDUCE_BLANKS HIST_IGNORE_SPACE
setopt NO_BG_NICE NO_HUP NO_LIST_BEEP LOCAL_OPTIONS LOCAL_TRAPS INTERACTIVE_COMMENTS NO_BANG_HIST

# 4. Ordered Plugin Contract (1st: Vi-Mode -> 2nd: Syntax -> 3rd: Suggestions)
mkdir -p "$XDG_CACHE_HOME/zsh"

unsetopt NO_UNSET
setopt NO_UNSET

for plugin in \
  "$HOME/.zsh/plugins/fast-syntax-highlighting/fast-syntax-highlighting.plugin.zsh" \
  "$HOME/.zsh/plugins/zsh-autosuggestions/zsh-autosuggestions.zsh" \
  "$HOME/.zsh/plugins/zsh-history-substring-search/zsh-history-substring-search.zsh"; do
  [[ -r "$plugin" ]] && source "$plugin"
done

bindkey '^[[A' history-substring-search-up 2>/dev/null || true
bindkey '^[[B' history-substring-search-down 2>/dev/null || true
if bindkey -l | grep -qx 'vicmd'; then
  bindkey -M vicmd 'k' history-substring-search-up 2>/dev/null || true
  bindkey -M vicmd 'j' history-substring-search-down 2>/dev/null || true
fi


# 5. Completions & Prompt Engines
autoload -Uz compinit
compinit -d "$XDG_CACHE_HOME/zsh/zcompdump-${ZSH_VERSION:-unknown}"
zstyle ':completion:*' menu select
zstyle ':completion:*' matcher-list 'm:{a-zA-Z}={A-Za-z}'

[[ -f "$HOME/.fzf.zsh" ]] && source "$HOME/.fzf.zsh"
[[ -s "$BUN_INSTALL/_bun" ]] && source "$BUN_INSTALL/_bun"
[[ -x /home/linuxbrew/.linuxbrew/bin/brew ]] && eval "$(/home/linuxbrew/.linuxbrew/bin/brew shellenv zsh)"
command -v starship >/dev/null 2>&1 && eval "$(starship init zsh)"
command -v zoxide >/dev/null 2>&1 && eval "$(zoxide init zsh)"

# 6. Modular Functions, Aliases & Local Overrides
[[ -r "$HOME/.config/zsh/20-functions.zsh" ]] && source "$HOME/.config/zsh/20-functions.zsh"
[[ -r "$HOME/.config/zsh/30-aliases.zsh" ]] && source "$HOME/.config/zsh/30-aliases.zsh"
[[ -r "$HOME/.zshrc.local" ]] && source "$HOME/.zshrc.local"

# >>> omega auto-cd >>>
if [[ -o interactive && -d "${HOME}/omega" ]]; then
  if [[ "${PWD}" == "${HOME}" || "${PWD}" == "/home/tangleroot013" ]]; then
    cd "${HOME}/omega" || true
  fi
fi
# <<< omega auto-cd <<<


[[ -r "$HOME/.config/zsh/10-native-zle-widgets.zsh" ]] && source "$HOME/.config/zsh/10-native-zle-widgets.zsh"
