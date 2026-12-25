#!/bin/sh
set -eu
umask 077

REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
HOOK_SRC="$REPO_ROOT/.githooks/pre-commit"
SRC_REL="tests/fixtures"
DST_REL="app/src/test/resources/fixtures"

fail_msg() {
    printf 'test_fixture_hook: %s\n' "$1" >&2
    exit 1
}

[ -x "$HOOK_SRC" ] || fail_msg "missing executable hook at $HOOK_SRC"
[ -d "$REPO_ROOT/$SRC_REL" ] || fail_msg "missing $SRC_REL"
[ -d "$REPO_ROOT/$DST_REL" ] || fail_msg "missing $DST_REL"

TMP_BASE="${TMPDIR:-/tmp}"
SCRATCH="$(mktemp -d "$TMP_BASE/fixture_hook_suite.XXXXXX")"
chmod 0700 "$SCRATCH"

cleanup() {
    rm -rf "$SCRATCH"
}
trap cleanup EXIT

REPO_COPY="$SCRATCH/repo"
git clone --no-hardlinks --quiet "$REPO_ROOT" "$REPO_COPY"
chmod 0700 "$REPO_COPY"

cd "$REPO_COPY"
git config user.name "fixture-hook-test"
git config user.email "fixture-hook-test@example.invalid"

mkdir -p .githooks
cp "$HOOK_SRC" .githooks/pre-commit
chmod 0700 .githooks .githooks/pre-commit
git config core.hooksPath .githooks

atomic_write_file() {
    target="$1"
    payload="$2"
    target_dir="$(dirname "$target")"
    mkdir -p "$target_dir"
    chmod 0700 "$target_dir"
    staged="$(mktemp "$target_dir/.tmp_stage.XXXXXX")"
    printf '%s' "$payload" > "$staged"
    chmod 0600 "$staged"
    mv -f "$staged" "$target"
}

regenerate_and_mirror_fixtures() {
    stage_dir="$SCRATCH/staged_fixtures"
    rm -rf "$stage_dir"
    mkdir -p "$stage_dir"
    chmod 0700 "$stage_dir"

    cp "$SRC_REL"/* "$stage_dir/"
    chmod 0600 "$stage_dir"/*
    rm -f "$stage_dir/FIXTURES.sha256"

    manifest_tmp="$SCRATCH/FIXTURES.sha256.tmp"
    : > "$manifest_tmp"
    chmod 0600 "$manifest_tmp"

    (
        cd "$stage_dir" || exit 1
        for f in $(LC_ALL=C ls -1); do
            [ -f "$f" ] || continue
            hash_line="$(LC_ALL=C sha256sum "$f")"
            printf '%s\n' "$hash_line" >> "$manifest_tmp"
        done
    )

    LC_ALL=C sort -k2 "$manifest_tmp" > "$stage_dir/FIXTURES.sha256"
    chmod 0600 "$stage_dir/FIXTURES.sha256"

    rm -rf "$SRC_REL" "$DST_REL"
    mkdir -p "$SRC_REL" "$DST_REL"
    chmod 0700 "$SRC_REL" "$DST_REL"

    cp "$stage_dir"/* "$SRC_REL/"
    cp "$stage_dir"/* "$DST_REL/"
    chmod 0600 "$SRC_REL"/* "$DST_REL"/*
}

run_hook_expect_fail() {
    case_name="$1"
    set +e
    .githooks/pre-commit >/dev/null 2>&1
    rc=$?
    set -e
    if [ "$rc" -eq 0 ]; then
        fail_msg "case [$case_name] unexpectedly passed (rc=0)"
    fi
    printf 'PASS [%s] blocked (rc=%d)\n' "$case_name" "$rc"
}

run_hook_expect_pass() {
    case_name="$1"
    .githooks/pre-commit
    printf 'PASS [%s] passed\n' "$case_name"
}

# 1. Clean baseline
run_hook_expect_pass "baseline-clean"

# 2. Unstaged manifest drift
zero_hash="0000000000000000000000000000000000000000000000000000000000000000"
atomic_write_file "$SRC_REL/FIXTURES.sha256" "${zero_hash}  audit_bundle_ok.v1.json
"
run_hook_expect_fail "unstaged-manifest-drift"
git checkout -- "$SRC_REL/FIXTURES.sha256"

# 3. Fixture edit staged without co-staged manifests
printf '\n' >> "$SRC_REL/audit_bundle_ok.v1.json"
git add "$SRC_REL/audit_bundle_ok.v1.json"
run_hook_expect_fail "missing-manifest-costaging"

# 4. Stale manifest staged + mirror parity broken
git add "$SRC_REL/FIXTURES.sha256"
run_hook_expect_fail "stale-hash-and-parity-drift"

# 5. Atomic refresh, mirror sync, and co-staged commit gate
git reset -q HEAD
git checkout -- "$SRC_REL" "$DST_REL"
atomic_write_file "$SRC_REL/audit_bundle_ok.v1.json" '{"status":"ok","refreshed":true}
'
regenerate_and_mirror_fixtures
git add "$SRC_REL" "$DST_REL"
run_hook_expect_pass "atomic-refresh-and-costaged-parity"

printf 'ALL FIXTURE HOOK TESTS PASSED\n'
