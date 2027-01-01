#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

pnpm nx run landing:lint
pnpm nx run landing:typecheck
pnpm nx run landing:build
