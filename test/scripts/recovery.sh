#!/usr/bin/env bash
# Stop and start the parts of a running production stack, and check that
# the testrunner connects again and runs a test after each one. A
# testrunner that cannot reach Redis exits, and Docker starts it again, so
# the stack must recover without help.
#
# Usage: COMPOSE_ARGS="--env-file .env -f deploy/docker-compose.production.yml" \
#          test/scripts/recovery.sh
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1}"
API_KEY="${API_KEY:-CHANGE_ME_API_KEY}"
LOCATION="${LOCATION:-default}"
TEST_URL="${TEST_URL:-https://www.sitespeed.io}"
read -r -a COMPOSE_ARGS_ARRAY <<< "${COMPOSE_ARGS:?Set COMPOSE_ARGS to the compose arguments of the stack}"

compose() {
  docker compose "${COMPOSE_ARGS_ARRAY[@]}" "$@"
}

log() {
  echo "[$(date +%H:%M:%S)] $*"
}

wait_for_testrunner() {
  for _ in $(seq 1 90); do
    if curl -fsS "$BASE_URL/api/testRunners" 2>/dev/null |
      jq -e --arg location "$LOCATION" 'any(.[]; .name == $location)' >/dev/null; then
      log "The testrunner for $LOCATION is connected"
      return 0
    fi
    sleep 2
  done
  log "ERROR: the testrunner for $LOCATION did not connect"
  return 1
}

run_test() {
  local body id status
  body=$(jq -n --arg url "$TEST_URL" --arg key "$API_KEY" --arg location "$LOCATION" \
    '{_: [$url], browsertime: {iterations: 1, headless: true, video: false, visualMetrics: false},
      api: {key: $key, location: $location, testType: "desktop"}}')
  id=$(curl -fsS -H 'Content-Type: application/json' -d "$body" "$BASE_URL/api/add" | jq -r .id)
  log "Added test $id"
  for _ in $(seq 1 100); do
    status=$(curl -fsS "$BASE_URL/api/status/$id" 2>/dev/null | jq -r .status || true)
    case "$status" in
      completed)
        log "Test $id completed"
        return 0
        ;;
      failed)
        log "ERROR: test $id failed"
        return 1
        ;;
    esac
    sleep 3
  done
  log "ERROR: test $id did not finish, last status: $status"
  return 1
}

check() {
  wait_for_testrunner
  run_test
}

fail() {
  log "ERROR: $1"
  compose ps -a
  compose logs --tail 40 sitespeed.io-testrunner sitespeed.io-server redis
  exit 1
}

scenario() {
  log "=== $1"
}

scenario "The stack is up"
check || fail "the stack does not run a test"

scenario "The server restarts"
compose restart sitespeed.io-server
check || fail "no test after a restart of the server"

scenario "The server is down for longer than the heartbeat"
compose stop sitespeed.io-server
sleep 45
compose start sitespeed.io-server
check || fail "no test after the server was down"

scenario "The server starts while Redis and PostgreSQL are down"
compose stop redis postgresql
compose restart sitespeed.io-server
sleep 40
[ "$(docker inspect -f '{{.State.Status}}' "$(compose ps -aq sitespeed.io-server)")" != exited ] ||
  fail "the server stopped while Redis and PostgreSQL were down"
compose start redis postgresql
check || fail "no test after the server started without Redis and PostgreSQL"

scenario "Redis restarts"
compose restart redis
check || fail "no test after a restart of Redis"

scenario "The testrunner starts while Redis is down"
compose stop redis
compose restart sitespeed.io-testrunner
sleep 20
# Docker does not start a container again that stops soon after its
# start, so the testrunner must wait for Redis.
[ "$(docker inspect -f '{{.State.Running}}' "$(compose ps -q sitespeed.io-testrunner)")" = true ] ||
  fail "the testrunner stopped while Redis was down"
compose start redis
check || fail "no test after the testrunner started without Redis"

scenario "The testrunner stops while it waits for Redis"
compose stop redis
compose restart sitespeed.io-testrunner
sleep 5
start=$(date +%s)
compose stop sitespeed.io-testrunner
[ $(($(date +%s) - start)) -lt 30 ] || fail "the testrunner did not stop while it waited for Redis"
compose start redis sitespeed.io-testrunner
check || fail "no test after the testrunner stopped while it waited for Redis"

scenario "The testrunner restarts"
compose restart sitespeed.io-testrunner
check || fail "no test after a restart of the testrunner"

scenario "The machine restarts (all containers stop and start)"
# At boot Docker starts the containers without the depends_on order of
# compose, so the testrunner can start before Redis.
containers=$(compose ps -q)
# shellcheck disable=SC2086
docker stop $containers >/dev/null
# shellcheck disable=SC2086
docker start $containers >/dev/null
check || fail "no test after all containers restarted"

log "The stack recovered in every scenario"
