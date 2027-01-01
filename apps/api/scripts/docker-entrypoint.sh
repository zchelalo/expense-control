#!/bin/sh
set -eu

KEY_DIR="${JWT_KEY_DIR:-/run/secrets/jwt}"

export JWT_ACCESS_PRIVATE_KEY_PATH="${JWT_ACCESS_PRIVATE_KEY_PATH:-$KEY_DIR/private_access.pem}"
export JWT_ACCESS_PUBLIC_KEY_PATH="${JWT_ACCESS_PUBLIC_KEY_PATH:-$KEY_DIR/public_access.pem}"
export JWT_REFRESH_PRIVATE_KEY_PATH="${JWT_REFRESH_PRIVATE_KEY_PATH:-$KEY_DIR/private_refresh.pem}"
export JWT_REFRESH_PUBLIC_KEY_PATH="${JWT_REFRESH_PUBLIC_KEY_PATH:-$KEY_DIR/public_refresh.pem}"

write_secret_file() {
  var_name="$1"
  target_path="$2"
  eval "value=\${$var_name-}"

  if [ -z "$value" ]; then
    return 0
  fi

  mkdir -p "$(dirname "$target_path")"
  umask 077
  printf '%s' "$value" > "$target_path"
}

write_secret_file "JWT_ACCESS_PRIVATE_KEY" "$JWT_ACCESS_PRIVATE_KEY_PATH"
write_secret_file "JWT_ACCESS_PUBLIC_KEY" "$JWT_ACCESS_PUBLIC_KEY_PATH"
write_secret_file "JWT_REFRESH_PRIVATE_KEY" "$JWT_REFRESH_PRIVATE_KEY_PATH"
write_secret_file "JWT_REFRESH_PUBLIC_KEY" "$JWT_REFRESH_PUBLIC_KEY_PATH"

should_run_migrations() {
  [ "${AUTO_RUN_MIGRATIONS:-false}" = "true" ] || return 1
  [ "$#" -gt 0 ] || return 1

  case "$1" in
    expense-control-back|/usr/local/bin/expense-control-back)
      return 0
      ;;
  esac

  return 1
}

if should_run_migrations "$@"; then
  /usr/local/bin/run-migrations.sh
fi

exec "$@"
