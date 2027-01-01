#!/usr/bin/env bash
# Validate Terraform with isolated provider data so local state/backends are
# never touched.
set -Eeuo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
tmp_root="$(mktemp -d "${TMPDIR:-/tmp}/expense-control-terraform-validate.XXXXXX")"
cleanup() {
  rm -rf "${tmp_root}"
}
trap cleanup EXIT

command -v terraform >/dev/null 2>&1 || {
  echo "terraform is required on the CI agent" >&2
  exit 1
}

for module in infra/live/dev; do
  export TF_DATA_DIR="${tmp_root}/${module##*/}"
  mkdir -p "${TF_DATA_DIR}"
  terraform -chdir="${root}/${module}" init -backend=false -input=false -lockfile=readonly >/dev/null
  terraform -chdir="${root}/${module}" fmt -check -recursive
  terraform -chdir="${root}/${module}" validate
done
