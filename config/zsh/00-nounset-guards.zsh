# ==============================================================================
# 00-nounset-guards.zsh — Global Parameter Safety (Wave 5.2 / OMEGA)
# Sourced BEFORE setopt NO_UNSET and before any plugins/prompts load.
# ==============================================================================

typeset -ga chpwd_functions
typeset -ga precmd_functions
typeset -ga preexec_functions

: ${VIRTUAL_ENV:=}
: ${STARSHIP_JOBS_COUNT:=0}
: ${_vtime_start_time:=}
: ${TMUX:=}
: ${NODE_PATH:=}
: ${ZVM_VI_ESCAPE_BINDKEY:="jk"}
: ${EZ_PREF_PROFILE:="omega-default"}
