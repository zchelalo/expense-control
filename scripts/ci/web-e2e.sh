#!/usr/bin/env bash
# Start an isolated API + Vite stack and run Playwright on desktop and mobile.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
API_DIR="$ROOT/apps/api"
WEB_DIR="$ROOT/apps/web"
E2E_DIR="$ROOT/apps/web-e2e"
SUFFIX="$$-$(date +%s)"
DB_CONTAINER="expense-control-e2e-db-${SUFFIX}"
TMP_DIR="$(mktemp -d)"
API_BIN="$TMP_DIR/expense-control-api"
API_PID=""
WEB_PID=""

cleanup() {
  local status=$?
  trap - EXIT INT TERM
  if [[ -n "$WEB_PID" ]]; then
    kill "$WEB_PID" >/dev/null 2>&1 || true
    wait "$WEB_PID" >/dev/null 2>&1 || true
  fi
  if [[ -n "$API_PID" ]]; then
    kill "$API_PID" >/dev/null 2>&1 || true
    wait "$API_PID" >/dev/null 2>&1 || true
  fi
  docker rm -f "$DB_CONTAINER" >/dev/null 2>&1 || true
  rm -rf "$TMP_DIR"
  exit "$status"
}
trap cleanup EXIT INT TERM

DB_PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')"
NETWORK_ARGS=(-p "127.0.0.1:${DB_PORT}:${DB_PORT}")
if [[ -f /.dockerenv ]]; then
  # Inside the Jenkins agent container, share the agent's network namespace
  # so the API/browser processes can reach 127.0.0.1:<port>.
  NETWORK_ARGS=(--network "container:$(hostname)")
fi

docker run -d --name "$DB_CONTAINER" \
  "${NETWORK_ARGS[@]}" \
  -e POSTGRES_PASSWORD=example \
  -e POSTGRES_DB=expense_control_test \
  postgres:17.6 -p "$DB_PORT" >/dev/null
for _ in $(seq 1 60); do
  if docker exec "$DB_CONTAINER" pg_isready -U postgres -p "$DB_PORT" >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done
docker exec "$DB_CONTAINER" pg_isready -U postgres -p "$DB_PORT" >/dev/null
for migration in $(ls "$API_DIR"/internal/db/migrations/*.up.sql | sort); do
  docker exec -i "$DB_CONTAINER" psql -p "$DB_PORT" -v ON_ERROR_STOP=1 -U postgres -d expense_control_test < "$migration" >/dev/null
done

API_PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')"
WEB_PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1]); s.close()')"

cd "$API_DIR"
if [[ ! -f keys/private_access.pem || ! -f keys/private_refresh.pem ]]; then
  ./scripts/create_keys.sh >/dev/null
fi
go build -o "$API_BIN" ./cmd/main.go
ENVIRONMENT=development \
SERVICE_NAME=expense-control-back \
PORT="$API_PORT" \
DB_HOST=127.0.0.1 DB_PORT="$DB_PORT" DB_USER=postgres DB_PASS=example DB_NAME=expense_control_test \
PAGINATOR_LIMIT_DEFAULT=10 ALLOWED_ORIGINS="http://127.0.0.1:${WEB_PORT}" \
OTEL_EXPORTER_OTLP_ENDPOINT='' OTEL_TRACES_SAMPLER_RATIO=1 \
ACCESS_TOKEN_TTL=15m REFRESH_TOKEN_TTL=720h \
JWT_ACCESS_PRIVATE_KEY_PATH=keys/private_access.pem JWT_ACCESS_PUBLIC_KEY_PATH=keys/public_access.pem \
JWT_REFRESH_PRIVATE_KEY_PATH=keys/private_refresh.pem JWT_REFRESH_PUBLIC_KEY_PATH=keys/public_refresh.pem \
"$API_BIN" >"$TMP_DIR/api.log" 2>&1 &
API_PID=$!

for _ in $(seq 1 80); do
  if curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 0.25
done
if ! curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null; then
  cat "$TMP_DIR/api.log" >&2
  exit 1
fi

cd "$WEB_DIR"
VITE_API_PROXY="http://127.0.0.1:${API_PORT}" \
  ./node_modules/.bin/vite --host 127.0.0.1 --port "$WEB_PORT" >"$TMP_DIR/web.log" 2>&1 &
WEB_PID=$!
for _ in $(seq 1 80); do
  if curl -sf "http://127.0.0.1:${WEB_PORT}/app/" >/dev/null; then
    break
  fi
  sleep 0.25
done
if ! curl -sf "http://127.0.0.1:${WEB_PORT}/app/" >/dev/null; then
  cat "$TMP_DIR/web.log" >&2
  exit 1
fi

cd "$E2E_DIR"
E2E_BASE_URL="http://127.0.0.1:${WEB_PORT}/app/" pnpm exec playwright test
