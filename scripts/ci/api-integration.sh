#!/usr/bin/env bash
# Starts an ephemeral PostgreSQL 17.6 container, applies every migration and
# exercises the financial flow against the real Go HTTP API.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
API_DIR="$ROOT/apps/api"
SUFFIX="$$-$(date +%s)"
DB_CONTAINER="expense-control-ci-db-${SUFFIX}"
TMP_DIR="$(mktemp -d)"
API_BIN="$TMP_DIR/expense-control-api"
COOKIE_JAR="$TMP_DIR/cookies.txt"
LOG_FILE="$TMP_DIR/api.log"
API_PID=""

cleanup() {
  local status=$?
  trap - EXIT INT TERM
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

cd "$API_DIR"
if [[ ! -f keys/private_access.pem || ! -f keys/private_refresh.pem ]]; then
  ./scripts/create_keys.sh >/dev/null
fi
go build -o "$API_BIN" ./cmd/main.go

export ENVIRONMENT=development
export SERVICE_NAME=expense-control-back
export PORT="$API_PORT"
export DB_HOST=127.0.0.1
export DB_PORT="$DB_PORT"
export DB_USER=postgres
export DB_PASS=example
export DB_NAME=expense_control_test
export PAGINATOR_LIMIT_DEFAULT=10
export ALLOWED_ORIGINS=http://127.0.0.1:5173
export OTEL_EXPORTER_OTLP_ENDPOINT=''
export OTEL_TRACES_SAMPLER_RATIO=1
export ACCESS_TOKEN_TTL=15m
export REFRESH_TOKEN_TTL=720h
export JWT_ACCESS_PRIVATE_KEY_PATH=keys/private_access.pem
export JWT_ACCESS_PUBLIC_KEY_PATH=keys/public_access.pem
export JWT_REFRESH_PRIVATE_KEY_PATH=keys/private_refresh.pem
export JWT_REFRESH_PUBLIC_KEY_PATH=keys/public_refresh.pem

"$API_BIN" >"$LOG_FILE" 2>&1 &
API_PID=$!

BASE="http://127.0.0.1:${API_PORT}/api/v1"
for _ in $(seq 1 80); do
  if curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 0.25
done
if ! curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null; then
  cat "$LOG_FILE" >&2
  exit 1
fi

json_field() {
  python3 -c 'import json,sys; data=json.load(sys.stdin)["data"]; print(eval(sys.argv[1], {}, {"d": data}))' "$1"
}

EMAIL="ci-$(date +%s)@example.com"
curl -sf -c "$COOKIE_JAR" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"Password123!\"}" \
  "$BASE/auth/register" >/dev/null

ACCOUNT_ID="$(curl -sf -b "$COOKIE_JAR" -H 'Content-Type: application/json' \
  -d '{"name":"Cuenta CI","kind":"debit_cash","balance":0}' "$BASE/accounts" | json_field 'd["id"]')"

MOVEMENT_ID="$(curl -sf -b "$COOKIE_JAR" -H 'Content-Type: application/json' \
  -d "{\"amount\":500,\"type\":\"expense\",\"account_id\":\"$ACCOUNT_ID\",\"description\":\"Compra CI\"}" "$BASE/movements" | json_field 'd["id"]')"

curl -sf -b "$COOKIE_JAR" -H 'Content-Type: application/json' \
  -d '{"amount":50,"description":"Sin cuenta"}' "$BASE/movements" >/dev/null

BALANCE="$(curl -sf -b "$COOKIE_JAR" "$BASE/accounts" | json_field 'd["accounts"][0]["balance"]')"
python3 -c 'import sys; assert float(sys.argv[1]) == -500, sys.argv[1]' "$BALANCE"

BUDGET_ID="$(curl -sf -b "$COOKIE_JAR" -H 'Content-Type: application/json' \
  -d "{\"name\":\"Presupuesto CI\",\"amount_limit\":300,\"starts_on\":\"2020-01-01\",\"ends_on\":\"2030-12-31\",\"timezone\":\"America/Mexico_City\",\"account_id\":\"$ACCOUNT_ID\"}" \
  "$BASE/budgets" | json_field 'd["id"]')"

curl -sf -b "$COOKIE_JAR" "$BASE/budgets" | python3 -c '
import json,sys
b = json.load(sys.stdin)["data"]["budgets"][0]
assert float(b["spent_amount"]) == 500, b
assert b["status"] == "exceeded", b
assert b["account_id"] is not None, b
'

CLIENT_ID="$(python3 -c 'import uuid; print(uuid.uuid4())')"
DRAFT_PAYLOAD="{\"drafts\":[{\"client_draft_id\":\"$CLIENT_ID\",\"dedupe_key\":\"ci:nu:1\",\"source_channel\":\"android_notification\",\"bank_key\":\"nu\",\"amount\":25,\"currency\":\"MXN\",\"merchant_name\":\"Cafe CI\",\"occurred_at\":\"2026-12-31T18:00:00Z\",\"suggested_account_id\":\"$ACCOUNT_ID\",\"parse_confidence\":\"high\"}]}"
DRAFT_ID="$(curl -sf -b "$COOKIE_JAR" -H 'Content-Type: application/json' -d "$DRAFT_PAYLOAD" "$BASE/drafts/batch" | json_field 'd["drafts"][0]["id"]')"
DRAFT_ID_TWICE="$(curl -sf -b "$COOKIE_JAR" -H 'Content-Type: application/json' -d "$DRAFT_PAYLOAD" "$BASE/drafts/batch" | json_field 'd["drafts"][0]["id"]')"
test "$DRAFT_ID" = "$DRAFT_ID_TWICE"

CONFIRMED_ID="$(curl -sf -b "$COOKIE_JAR" -X POST "$BASE/drafts/$DRAFT_ID/confirm" | json_field 'd["id"]')"
CONFIRMED_AGAIN="$(curl -sf -b "$COOKIE_JAR" -X POST "$BASE/drafts/$DRAFT_ID/confirm" | json_field 'd["id"]')"
test "$CONFIRMED_ID" = "$CONFIRMED_AGAIN"

curl -sf -b "$COOKIE_JAR" "$BASE/budgets" | python3 -c '
import json,sys
b = json.load(sys.stdin)["data"]["budgets"][0]
assert float(b["spent_amount"]) == 525, b
'

curl -sf -b "$COOKIE_JAR" -X DELETE "$BASE/movements/$CONFIRMED_ID" -o /dev/null
FINAL_BALANCE="$(curl -sf -b "$COOKIE_JAR" "$BASE/accounts" | json_field 'd["accounts"][0]["balance"]')"
python3 -c 'import sys; assert float(sys.argv[1]) == -500, sys.argv[1]' "$FINAL_BALANCE"
curl -sf -b "$COOKIE_JAR" "$BASE/budgets" | python3 -c '
import json,sys
b = json.load(sys.stdin)["data"]["budgets"][0]
assert float(b["spent_amount"]) == 500, b
'

curl -sf -b "$COOKIE_JAR" "$BASE/movements/$MOVEMENT_ID" >/dev/null
echo "API integration OK (budget $BUDGET_ID)"
