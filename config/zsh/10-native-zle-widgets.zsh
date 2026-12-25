# 10-native-zle-widgets.zsh — Native Zsh zle widgets (nounset-safe replacement for zvm_define_widget)

define_native_widget() {
  local widget_name="${1:-}"
  local func_name="${2:-}"

  if [[ -z "$widget_name" || -z "$func_name" ]]; then
    print -u2 "define_native_widget: expected <widget_name> <func_name>"
    return 1
  fi

  if ! typeset -f "$func_name" >/dev/null 2>&1; then
    print -u2 "define_native_widget: function '$func_name' is not defined"
    return 1
  fi

  zle -N "$widget_name" "$func_name"
}

# Example native widgets with local nounset protection
omega_accept_line_guard() {
  setopt local_options no_unset
  local current_buffer="${BUFFER:-}"
  if [[ -n "$current_buffer" ]]; then
    zle accept-line
  else
    zle accept-line
  fi
}

omega_vi_insert_bol() {
  setopt local_options no_unset
  zle beginning-of-line
  zle vi-insert
}

omega_vi_append_eol() {
  setopt local_options no_unset
  zle end-of-line
  zle vi-insert
}

# Register widgets via native zle instead of zvm_define_widget
define_native_widget "omega-accept-line" "omega_accept_line_guard"
define_native_widget "omega-vi-insert-bol" "omega_vi_insert_bol"
define_native_widget "omega-vi-append-eol" "omega_vi_append_eol"

# Optional keybindings in viins / vicmd / emacs keymaps if active
if bindkey -l | grep -qx 'viins'; then
  bindkey -M viins '^I' expand-or-complete 2>/dev/null || true
fi
if bindkey -l | grep -qx 'vicmd'; then
  bindkey -M vicmd '0' omega-vi-insert-bol 2>/dev/null || true
  bindkey -M vicmd '$' omega-vi-append-eol 2>/dev/null || true
fi
