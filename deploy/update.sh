#!/usr/bin/env bash
# deploy/update.sh — set up or update an onlinetest installation in place.
# Use this on a production host instead of running `docker compose`
# commands by hand.
#
# Usage:
#   ./deploy/update.sh [--mode all-in-one|server|testrunner|local]
#                      [--domain DOMAIN] [--version X.Y.Z] [--no-start]
#                      [--testrunner-env]
#
# Examples:
#   ./deploy/update.sh --domain foo.com           # first install (all-in-one)
#   ./deploy/update.sh                            # all-in-one, versions from .env
#   ./deploy/update.sh --mode server              # server box (multi-server)
#   ./deploy/update.sh --mode testrunner          # testrunner box (multi-server)
#   ./deploy/update.sh --version 3.4.0            # pin server & testrunner to 3.4.0
#   ./deploy/update.sh --mode local               # try it on your own machine
#   ./deploy/update.sh --mode server --testrunner-env
#                                    # print what a testrunner's .env needs
#
# First install (all-in-one and local): when .env is missing, the script
# creates it from .env.example and generates the passwords. All-in-one also
# does this when .env still has CHANGE_ME values, and sets the domain and
# the URLs that use it.
# --no-start does only that and does not start the containers.
# --testrunner-env prints the lines from this .env that a testrunner on
# another machine needs, and does nothing else.
#
# Modes:
#   all-in-one  — single host running Caddy + server + testrunner + deps.
#                 Uses deploy/docker-compose.production.yml.
#   server      — multi-server "server" host running deps + server only.
#                 Uses deploy/docker-compose.production-server.yml.
#   testrunner  — multi-server "testrunner" host.
#                 Uses deploy/docker-compose.production-testrunner.yml.
#   local       — everything on this machine without HTTPS, for trying
#                 onlinetest. Uses the docker-compose.*.yml files in the
#                 repo root.
#
# Requirements: docker, docker compose v2. For server and testrunner, .env
# at the repo root.

set -euo pipefail

MODE="all-in-one"
VERSION=""
DOMAIN=""
NO_START=0
TESTRUNNER_ENV=0

usage() {
  sed -n '2,42p' "$0" | sed 's/^# \{0,1\}//'
}

while [[ $# -gt 0 ]]; do
  # Accept --option=value as well as --option value
  if [[ "$1" == --*=* ]]; then
    set -- "${1%%=*}" "${1#*=}" "${@:2}"
  fi
  case "$1" in
    --mode)
      MODE="${2:-}"
      if [ -z "$MODE" ]; then echo "--mode requires a value" >&2; exit 1; fi
      shift 2
      ;;
    --version)
      VERSION="${2:-}"
      if [ -z "$VERSION" ]; then echo "--version requires a value" >&2; exit 1; fi
      shift 2
      ;;
    --domain)
      DOMAIN="${2:-}"
      if [ -z "$DOMAIN" ]; then echo "--domain requires a value" >&2; exit 1; fi
      shift 2
      ;;
    --no-start)
      NO_START=1
      shift
      ;;
    --testrunner-env)
      TESTRUNNER_ENV=1
      shift
      ;;
    -h|--help)
      usage; exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

if ! command -v docker >/dev/null 2>&1; then
  echo "Error: docker not found in PATH" >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "Error: docker compose v2 not available (this script does not use docker-compose v1)" >&2
  exit 1
fi

# Compose reads .env next to the compose file, not from the repository root,
# so give it the file here. Without it the image tags are empty.
case "$MODE" in
  all-in-one)
    COMPOSE_FILES=(--env-file .env -f deploy/docker-compose.production.yml)
    ;;
  server)
    COMPOSE_FILES=(--env-file .env -f deploy/docker-compose.production-server.yml)
    ;;
  testrunner)
    COMPOSE_FILES=(--env-file .env -f deploy/docker-compose.production-testrunner.yml)
    ;;
  local)
    COMPOSE_FILES=(--env-file .env -f docker-compose.dependencies.yml -f docker-compose.server.yml -f docker-compose.testrunner.yml)
    ;;
  *)
    echo "Unknown --mode: $MODE (expected all-in-one|server|testrunner|local)" >&2
    exit 1
    ;;
esac

# A testrunner on another machine needs the same passwords and secret as the
# server. Print them, so the operator does not have to find them one by one.
if [ "$TESTRUNNER_ENV" -eq 1 ]; then
  if [ ! -f .env ]; then
    echo "Error: run this on the server machine, next to its .env" >&2
    exit 1
  fi
  env_value() { grep -m1 "^$1=" .env | cut -d= -f2- || true; }
  cat <<EOF
# Add these lines to .env on the testrunner machine. Replace
# SERVER_ADDRESS with the address of this server that the testrunner
# can reach, and choose a LOCATION_NAME and a LOCATION_HOSTNAME.
REDIS_HOST=SERVER_ADDRESS
REDIS_PASSWORD=$(env_value REDIS_PASSWORD)
QUEUE_SECRET=$(env_value QUEUE_SECRET)
RESULT_BASE_URL=$(env_value RESULT_BASE_URL)
LOCATION_NAME="default"
LOCATION_HOSTNAME=
EOF
  # An empty endpoint means that the testrunners upload with scp
  if grep -qE '^SITESPEED_IO_S3_ENDPOINT=("")?[[:space:]]*$' .env; then
    echo "SITESPEED_IO_S3_ENDPOINT="
  else
    echo "SITESPEED_IO_S3_ENDPOINT=http://SERVER_ADDRESS:9000"
    echo "MINIO_USER=$(env_value MINIO_USER)"
    echo "MINIO_PASSWORD=$(env_value MINIO_PASSWORD)"
  fi
  exit 0
fi

# Set KEY=VALUE in .env. Replace the first KEY= line, remove the other
# KEY= lines, and add the line if it is missing.
set_env() {
  local tmp
  tmp="$(mktemp "${REPO_ROOT}/.env.update.XXXXXX")"
  KEY="$1" VALUE="$2" awk '
    index($0, ENVIRON["KEY"] "=") == 1 { if (!done) print ENVIRON["KEY"] "=" ENVIRON["VALUE"]; done = 1; next }
    { print }
    END { if (!done) print ENVIRON["KEY"] "=" ENVIRON["VALUE"] }
  ' .env > "$tmp"
  mv "$tmp" .env
}

# The server signs the tests with QUEUE_SECRET and the testrunner runs only
# signed tests. All-in-one and local have one .env for both, so an existing
# install gets a secret here. A placeholder copied from .env.example must not
# start the first install below again. A multi-server setup needs the same
# value on every machine, so the operator sets it there.
has_queue_secret() {
  grep -qE '^QUEUE_SECRET="?[A-Za-z0-9]' .env && ! grep -qE '^QUEUE_SECRET="?CHANGE_ME_' .env
}
if [ -f .env ] && { [ "$MODE" = "all-in-one" ] || [ "$MODE" = "local" ]; } && ! has_queue_secret; then
  set_env QUEUE_SECRET "$(head -c 24 /dev/urandom | od -An -tx1 | tr -d " \n")"
  echo ">> Generated QUEUE_SECRET in .env: the testrunner now runs only tests from the server"
fi

INSTALL=0
# A local .env copied by hand can keep its CHANGE_ME values, because the
# PostgreSQL volume only reads the password when it is created.
if [ ! -f .env ] || { [ "$MODE" != "local" ] && grep -qE '^[A-Z_]+=CHANGE_ME_' .env; }; then
  if [ "$MODE" = "server" ] || [ "$MODE" = "testrunner" ]; then
    echo "Error: .env is missing or still has CHANGE_ME values." >&2
    if [ -f .env ]; then
      echo "       Change: $(grep -oE '^[A-Z_]+=CHANGE_ME_' .env | cut -d= -f1 | tr '\n' ' ')" >&2
    fi
    echo "       For multi-server setups, copy .env from the server box and" >&2
    echo "       adjust it per deploy/PRODUCTION.md before running this script." >&2
    exit 1
  fi
  if [ "$MODE" = "all-in-one" ] && [ -z "$DOMAIN" ] && [ -t 0 ]; then
    read -r -p "Public domain for this onlinetest instance (for example onlinetest.example.com): " DOMAIN
  fi
  if [ "$MODE" = "all-in-one" ] && [ -z "$DOMAIN" ]; then
    echo "Error: first install needs the public domain. Run again with --domain your.domain.com" >&2
    exit 1
  fi

  echo ">> First install: writing .env"
  if [ ! -f .env ]; then
    cp .env.example .env
  fi
  if [ "$MODE" = "all-in-one" ]; then
    set_env DOMAIN "$DOMAIN"
    set_env RESULT_BASE_URL "\"https://${DOMAIN}/sitespeedio\""
    set_env SITESPEED.IO_HTML_HOMEURL "\"https://${DOMAIN}/\""
    # Everyone on a public server would see and change the labels
    set_env ALLOWLABELEDIT false
  else
    # Plain "docker compose logs" and "docker compose down" use these files
    set_env COMPOSE_FILE "docker-compose.dependencies.yml:docker-compose.server.yml:docker-compose.testrunner.yml"
    # Docker on macOS cannot throttle, so offer only native
    if [ "$(uname -s)" = "Darwin" ]; then
      set_env LOCATION_CONNECTIVITY native
    fi
  fi
  PLACEHOLDERS="$(grep -oE '^[A-Z_]+=CHANGE_ME_' .env | cut -d= -f1)"
  for key in $PLACEHOLDERS; do
    # Hex, because base64 has "+", which is a space in a URL (?api.key=)
    set_env "$key" "$(head -c 24 /dev/urandom | od -An -tx1 | tr -d " \n")"
    echo "   Generated $key"
  done
  chmod 600 .env
  INSTALL=1
elif [ -n "$DOMAIN" ]; then
  echo "Warning: --domain is only used on the first install. To change the domain, edit DOMAIN, RESULT_BASE_URL and SITESPEED.IO_HTML_HOMEURL in .env." >&2
fi

# A testrunner in Docker gets the container ID as its name, which changes on
# each update, so name it after the machine.
if [ "$MODE" != "server" ] && ! grep -qE '^LOCATION_HOSTNAME=.' .env; then
  set_env LOCATION_HOSTNAME "$(hostname -s)"
  echo ">> Set LOCATION_HOSTNAME=$(hostname -s) in .env: the name of this testrunner in the admin page and the metrics"
fi

# Your own settings for the server. Docker makes a folder when a file to
# mount does not exist, so make the file before the server starts.
if [ "$MODE" != "testrunner" ] && [ ! -e server.local.yaml ]; then
  cat > server.local.yaml <<'LOCAL'
# Your own settings for the onlinetest server, in the same format as
# server/config/server.yaml. They override its defaults, and updates do not
# change this file. A setting in .env overrides this file, so remove a
# setting from .env when you move it here. Keep passwords and keys in .env.
LOCAL
  echo ">> Created server.local.yaml for your own settings"
fi

# A new release can add settings to .env.example, but it does not change .env
# sort and comm must use the same order. On Ubuntu 26.04 (Rust coreutils)
# they do not agree in en_US.UTF-8, and comm then stops the script (set -e).
MISSING="$(LC_ALL=C comm -23 <(grep -oE '^[A-Za-z_.]+=' .env.example | LC_ALL=C sort -u) <(grep -oE '^[A-Za-z_.]+=' .env | LC_ALL=C sort -u) | tr -d =)"
if [ -n "$MISSING" ]; then
  echo "Warning: these settings from .env.example are not in .env. Copy them over:" >&2
  echo "   ${MISSING//$'\n'/$'\n'   }" >&2
fi

if { [ "$MODE" = "server" ] || [ "$MODE" = "testrunner" ]; } && ! has_queue_secret; then
  echo "Warning: QUEUE_SECRET is not set, so the testrunners run every test in Redis, also tests that did not come from the server." >&2
  echo "   Make one with: openssl rand -hex 24" >&2
  echo "   Put the same value in .env on the server and on every testrunner, the server first, and run update.sh again." >&2
fi

if [ -n "$VERSION" ]; then
  # Rewrite the two version pins in .env atomically. awk handles the keys
  # that already exist; we don't add them if they're missing, on the
  # assumption the operator started from .env.example which already
  # documents both.
  TMP="$(mktemp "${REPO_ROOT}/.env.update.XXXXXX")"
  trap 'rm -f "$TMP"' EXIT
  awk -v v="$VERSION" '
    /^SITESPEED_IO_SERVER_VERSION=/ { print "SITESPEED_IO_SERVER_VERSION=" v; next }
    /^SITESPEED_IO_TESTRUNNER_VERSION=/ { print "SITESPEED_IO_TESTRUNNER_VERSION=" v; next }
    { print }
  ' .env > "$TMP"
  mv "$TMP" .env
  trap - EXIT
  echo "Pinned server/testrunner versions to $VERSION in .env"
fi

if [ "$NO_START" -eq 1 ]; then
  echo ">> --no-start: .env is ready, containers not started."
  exit 0
fi

echo ">> Pulling images (mode=$MODE)…"
docker compose "${COMPOSE_FILES[@]}" pull

# The testrunner starts the sitespeed.io container itself, so compose does not
# pull it. Without this, the first image that was pulled stays forever.
if [ "$MODE" != "server" ]; then
  SITESPEED_IO_CONTAINER="$(grep -m1 '^SITESPEED_IO_CONTAINER=' .env | cut -d= -f2- | tr -d '"' || true)"
  if [ -n "$SITESPEED_IO_CONTAINER" ]; then
    docker pull "$SITESPEED_IO_CONTAINER"
  fi
fi

# The testrunners can upload the results with scp instead of to S3. Then
# the server box does not need SeaweedFS, and a running SeaweedFS stops.
UP_OPTIONS=()
if [ "$MODE" = "server" ]; then
  # Only an empty value turns SeaweedFS off. A .env without the setting
  # keeps SeaweedFS.
  if grep -qE '^SITESPEED_IO_S3_ENDPOINT=("")?[[:space:]]*$' .env; then
    echo ">> SITESPEED_IO_S3_ENDPOINT is empty: SeaweedFS does not run"
    UP_OPTIONS=(--scale seaweedfs=0 --scale seaweedfs-init=0)
  fi
fi

echo ">> Restarting services…"
docker compose "${COMPOSE_FILES[@]}" up -d --remove-orphans ${UP_OPTIONS[@]+"${UP_OPTIONS[@]}"}

echo ">> Container status:"
docker compose "${COMPOSE_FILES[@]}" ps

# macOS does not have timeout
if command -v timeout >/dev/null 2>&1; then
  echo ">> Tailing logs for 10 seconds (Ctrl+C to keep watching)…"
  # `timeout` returns 124 when it kills the process — that's the success path
  # here, so swallow the non-zero exit. Plain `|| true` keeps `set -e` happy.
  timeout 10 docker compose "${COMPOSE_FILES[@]}" logs --tail 30 -f || true
fi

if [ "$MODE" = "local" ]; then
  API_KEY="$(grep -m1 '^API_KEY=' .env | cut -d= -f2-)"
  cat <<EOF

================================================================
 onlinetest runs at http://127.0.0.1:3000/
 Add a test from the command line:
   sitespeed.io --api.hostname 127.0.0.1 --api.location default \\
     --api.key ${API_KEY} --api.testType desktop https://www.sitespeed.io
 The command needs sitespeed.io: npm install -g sitespeed.io
 Update: ./deploy/update.sh --mode local   Stop: docker compose down
================================================================
EOF
elif [ "$INSTALL" -eq 1 ]; then
  cat <<EOF

================================================================
 onlinetest is installed: https://${DOMAIN}/
 Admin: https://${DOMAIN}/admin/ (the login and password are in .env)

 Point DNS for ${DOMAIN} at this server. Caddy gets a Let's Encrypt
 certificate on the first request after DNS resolves.
EOF
  if grep -qE '^VALID_TEST_DOMAINS=\.\*$' .env; then
    cat <<'EOF'

 WARNING: VALID_TEST_DOMAINS is ".*", so anyone who can reach this
 server can test any URL. Restrict it in .env, or set basicAuth or
 api.key in server/config/server.yaml, then run this script again.
EOF
  fi
  echo "================================================================"
fi

echo ">> Done."
