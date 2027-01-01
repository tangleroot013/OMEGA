#!/usr/bin/env bash
set -euo pipefail

OMEGA_ROOT="${OMEGA_ROOT:-${HOME}/omega}"
REPOS_DIR="${REPOS_DIR:-${OMEGA_ROOT}/bilbywilby_github_repos}"
GH_USER="${GH_USER:-tangleroot013}"
MAX_DIRTY="${MAX_DIRTY:-200}"
VISIBILITY="--public"
CREATE_MISSING=0
APPLY_MODE=0
REBASE_AUTOSTASH=0
TARGETS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --apply) APPLY_MODE=1 ;;
    --create-missing) CREATE_MISSING=1 ;;
    --rebase-autostash) REBASE_AUTOSTASH=1 ;;
    --public) VISIBILITY="--public" ;;
    --private) VISIBILITY="--private" ;;
    --max-dirty) MAX_DIRTY="$2"; shift ;;
    --target) TARGETS+=("$2"); shift ;;
    *) echo "Unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done

if [[ ! -d "$REPOS_DIR" ]]; then
  echo "REPOS_DIR not found: $REPOS_DIR" >&2
  exit 1
fi

PY_BIN="${OMEGA_ROOT}/.venv/bin/python"
[[ -x "$PY_BIN" ]] || PY_BIN="python3"

TARGET_CSV=""
if [[ ${#TARGETS[@]} -gt 0 ]]; then
  TARGET_CSV="$(IFS=,; echo "${TARGETS[*]}")"
fi

"$PY_BIN" - "$REPOS_DIR" "$GH_USER" "$MAX_DIRTY" "$VISIBILITY" "$CREATE_MISSING" "$APPLY_MODE" "$REBASE_AUTOSTASH" "$TARGET_CSV" <<'PY'
import json
import subprocess
import sys
from pathlib import Path

base = Path(sys.argv[1])
gh_user = sys.argv[2]
max_dirty = int(sys.argv[3])
visibility = sys.argv[4]
create_missing = sys.argv[5] == "1"
apply_mode = sys.argv[6] == "1"
rebase_autostash = sys.argv[7] == "1"
targets = {t.strip() for t in sys.argv[8].split(",") if t.strip()}


def run_git(repo: Path, *args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True)


def tail_msg(proc: subprocess.CompletedProcess) -> str:
    text = (proc.stderr or proc.stdout or "").strip()
    if not text:
        return "unknown error"
    return text.splitlines()[-1][:100]


existing = set()
ls_res = subprocess.run(
    ["gh", "repo", "list", gh_user, "--limit", "1000", "--json", "name"],
    capture_output=True, text=True
)
if ls_res.returncode == 0 and ls_res.stdout.strip():
    try:
        existing = {row["name"] for row in json.loads(ls_res.stdout)}
    except (json.JSONDecodeError, KeyError, TypeError):
        pass

created = committed = pushed = rebased = 0
skipped_dirty = skipped_detached = skipped_missing = failed = 0

for p in sorted(base.iterdir()):
    if not (p.is_dir() and (p / ".git").exists()):
        continue
    if targets and p.name not in targets:
        continue

    dirty_lines = [
        ln for ln in run_git(p, "status", "--short").stdout.splitlines() if ln.strip()
    ]
    branch = run_git(p, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip()

    if not branch or branch == "HEAD":
        skipped_detached += 1
        print(f"SKIP_DETACHED | {p.name}")
        continue
    if len(dirty_lines) > max_dirty:
        skipped_dirty += 1
        print(f"SKIP_DIRTY    | {p.name} (dirty={len(dirty_lines)} > {max_dirty})")
        continue

    if p.name not in existing:
        if not create_missing:
            skipped_missing += 1
            print(f"SKIP_MISSING  | {p.name}")
            continue
        if apply_mode:
            cr = subprocess.run(
                ["gh", "repo", "create", f"{gh_user}/{p.name}", visibility],
                capture_output=True, text=True
            )
            if cr.returncode != 0:
                failed += 1
                print(f"CREATE_ERR    | {p.name} | {tail_msg(cr)}")
                continue
            existing.add(p.name)
            created += 1
            print(f"CREATED       | {p.name} ({visibility})")
        else:
            print(f"DRY_CREATE    | {p.name} ({visibility})")
            continue

    target_url = f"https://github.com/{gh_user}/{p.name}.git"
    current_origin = run_git(p, "remote", "get-url", "origin").stdout.strip()
    has_upstream = run_git(p, "remote", "get-url", "upstream").returncode == 0
    preserve_upstream = (
        bool(current_origin)
        and f"/{gh_user}/" not in current_origin
        and not has_upstream
    )

    if not apply_mode:
        up_note = f", preserve upstream={current_origin}" if preserve_upstream else ""
        rb_note = ", rebase-autostash" if rebase_autostash else ""
        print(f"DRY_PUSH      | {p.name} ({branch}, dirty={len(dirty_lines)}{up_note}{rb_note}) -> {target_url}")
        continue

    # Preserve non-target origin as upstream before retargeting origin
    if preserve_upstream:
        up_res = run_git(p, "remote", "add", "upstream", current_origin)
        if up_res.returncode == 0:
            print(f"UPSTREAM_SET  | {p.name} -> {current_origin}")
        else:
            print(f"UPSTREAM_ERR  | {p.name} | {tail_msg(up_res)}")

    # Optional rebase with autostash before committing/pushing
    if rebase_autostash:
        ref_remote = None
        if run_git(p, "rev-parse", "--verify", "--quiet", f"upstream/{branch}").returncode == 0:
            ref_remote = "upstream"
        elif run_git(p, "rev-parse", "--verify", "--quiet", f"origin/{branch}").returncode == 0:
            ref_remote = "origin"

        if ref_remote:
            rb_res = run_git(p, "pull", "--rebase", "--autostash", ref_remote, branch)
            if rb_res.returncode != 0:
                run_git(p, "rebase", "--abort")
                failed += 1
                print(f"REBASE_ERR    | {p.name} ({ref_remote}/{branch}) | {tail_msg(rb_res)}")
                continue
            rebased += 1
            print(f"REBASED       | {p.name} ({ref_remote}/{branch})")

    # Stage and commit dirty changes with explicit error handling
    if dirty_lines:
        add_res = run_git(p, "add", "-A")
        if add_res.returncode != 0:
            failed += 1
            print(f"ADD_ERR       | {p.name} | {tail_msg(add_res)}")
            continue

        if run_git(p, "diff", "--cached", "--quiet").returncode != 0:
            c_res = run_git(p, "commit", "-m", "chore: sync omega changes")
            if c_res.returncode != 0:
                failed += 1
                print(f"COMMIT_ERR    | {p.name} | {tail_msg(c_res)}")
                continue
            committed += 1

    # Ensure origin points to target_url and push
    if current_origin:
        run_git(p, "remote", "set-url", "origin", target_url)
    else:
        run_git(p, "remote", "add", "origin", target_url)

    pr = run_git(p, "push", "-u", "origin", branch)
    if pr.returncode == 0:
        pushed += 1
        print(f"PUSHED        | {p.name} ({branch})")
    else:
        failed += 1
        print(f"PUSH_ERR      | {p.name} ({branch}) | {tail_msg(pr)}")

print(
    f"\nSummary (apply={apply_mode}): created={created}, rebased={rebased}, "
    f"committed={committed}, pushed={pushed}, skipped_missing={skipped_missing}, "
    f"skipped_dirty={skipped_dirty}, skipped_detached={skipped_detached}, failed={failed}"
)
PY
