#!/usr/bin/env bash
# Validate affected Nx projects. In Jenkins PR builds, only skip unaffected
# projects when a valid merge base with the target branch exists.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

TARGETS="${NX_AFFECTED_TARGETS:-lint,typecheck,test,build}"
EXCLUDE="${NX_AFFECTED_EXCLUDE:-landing,mobile}"

run_full() {
  pnpm nx run-many -t "$TARGETS" --exclude="$EXCLUDE"
}

if [[ -z "${CHANGE_ID:-}" ]]; then
  run_full
  exit 0
fi

candidates=()
if [[ -n "${CHANGE_BASE:-}" ]]; then
  candidates+=("$CHANGE_BASE")
  if [[ "$CHANGE_BASE" != origin/* && "$CHANGE_BASE" != refs/* && "$CHANGE_BASE" != /* ]]; then
    candidates+=("origin/${CHANGE_BASE}")
  fi
fi
if [[ -n "${CHANGE_TARGET:-}" ]]; then
  candidates+=("origin/${CHANGE_TARGET}")
fi

common=""
for candidate in "${candidates[@]}"; do
  if ! git rev-parse --verify "${candidate}^{commit}" >/dev/null 2>&1; then
    continue
  fi
  if merge_base="$(git merge-base "${candidate}^{commit}" HEAD 2>/dev/null)" && [[ -n "$merge_base" ]]; then
    common="$merge_base"
    break
  fi
done

if [[ -z "$common" ]]; then
  echo "No valid PR base for HEAD; running full workspace validation." >&2
  run_full
  exit 0
fi

pnpm nx affected -t "$TARGETS" --base="$common" --head=HEAD --exclude="$EXCLUDE"
