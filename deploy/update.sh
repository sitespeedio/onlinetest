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
# First install (all-in-one, server and local): when .env is missing, the
# script creates it from .env.example and generates the passwords.
# All-in-one and server also do this when .env still has CHANGE_ME values,
# and set the domain and the URLs that use it. A testrunner on its own
# machine needs only the lines that --testrunner-env prints on the server.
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
    COMPOSE_PATHS=(deploy/docker-compose.production.yml)
    ;;
  server)
    COMPOSE_FILES=(--env-file .env -f deploy/docker-compose.production-server.yml)
    COMPOSE_PATHS=(deploy/docker-compose.production-server.yml)
    ;;
  testrunner)
    COMPOSE_FILES=(--env-file .env -f deploy/docker-compose.production-testrunner.yml)
    COMPOSE_PATHS=(deploy/docker-compose.production-testrunner.yml)
    ;;
  local)
    COMPOSE_FILES=(--env-file .env -f docker-compose.dependencies.yml -f docker-compose.server.yml -f docker-compose.testrunner.yml)
    COMPOSE_PATHS=(docker-compose.dependencies.yml docker-compose.server.yml docker-compose.testrunner.yml)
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
    # Without the setting both use the default login
    if [ -n "$(env_value MINIO_USER)" ]; then
      echo "MINIO_USER=$(env_value MINIO_USER)"
    fi
    echo "MINIO_PASSWORD=$(env_value MINIO_PASSWORD)"
  fi
  exit 0
fi

# The value that the compose files of this mode use when .env does not set
# KEY: the version that this release was tested with.
release_default() {
  local file match
  for file in "${COMPOSE_PATHS[@]}"; do
    # No pipes: with pipefail, grep without a match or an early head stops the script
    match="$(grep -m1 -oE "\\\$\{$1:?-[^}]*\}" "$file" || true)"
    match="${match%%$'\n'*}"
    if [ -n "$match" ]; then
      match="${match#*-}"
      echo "${match%\}}"
      return
    fi
  done
}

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
# A testrunner on its own machine uses only these secrets from .env, so its
# .env can be just the lines that --testrunner-env prints on the server.
TESTRUNNER_SECRETS='^(REDIS_PASSWORD|QUEUE_SECRET|MINIO_PASSWORD)=CHANGE_ME_'
if [ "$MODE" = "testrunner" ]; then
  if [ ! -f .env ] || ! grep -qE '^REDIS_PASSWORD=.' .env || grep -qE "$TESTRUNNER_SECRETS" .env; then
    echo "Error: .env is missing, or does not have the passwords of the server." >&2
    echo "       On the server machine, run" >&2
    echo "         ./deploy/update.sh --mode server --testrunner-env" >&2
    echo "       and put the lines that it prints in .env on this machine." >&2
    exit 1
  fi
elif [ ! -f .env ] || { [ "$MODE" != "local" ] && grep -qE '^[A-Z_]+=CHANGE_ME_' .env; }; then
  if [ "$MODE" != "local" ] && [ -z "$DOMAIN" ] && [ -t 0 ]; then
    read -r -p "Public domain for this onlinetest instance (for example onlinetest.example.com): " DOMAIN
  fi
  if [ "$MODE" != "local" ] && [ -z "$DOMAIN" ]; then
    echo "Error: first install needs the public domain. Run again with --domain your.domain.com" >&2
    exit 1
  fi

  echo ">> First install: writing .env"
  if [ ! -f .env ]; then
    cp .env.example .env
  fi
  if [ "$MODE" != "local" ]; then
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
MISSING=""
[ "$MODE" != "testrunner" ] && MISSING="$(LC_ALL=C comm -23 <(grep -oE '^[A-Za-z_.]+=' .env.example | LC_ALL=C sort -u) <(grep -oE '^[A-Za-z_.]+=' .env | LC_ALL=C sort -u) | tr -d =)"
if [ -n "$MISSING" ]; then
  echo "Warning: these settings from .env.example are not in .env. Copy them over:" >&2
  echo "   ${MISSING//$'\n'/$'\n'   }" >&2
fi

# An .env from an older release pins the versions that it was installed
# with, so an update did not change them. A tag with only the major version
# of sitespeed.io came from .env.example, an exact version is a choice.
for key in SITESPEED_IO_CONTAINER REDIS_DOCKER_VERSION POSTGRESQL_DOCKER_VERSION SEAWEEDFS_DOCKER_VERSION; do
  pinned="$(grep -m1 "^$key=" .env | cut -d= -f2- | tr -d '"' || true)"
  release="$(release_default "$key")"
  if [ -z "$pinned" ] || [ -z "$release" ] || [ "$pinned" = "$release" ]; then
    continue
  fi
  if [ "$key" = "SITESPEED_IO_CONTAINER" ] && ! [[ "$pinned" =~ ^sitespeedio/sitespeed\.io:[0-9]+$ ]]; then
    continue
  fi
  echo "Warning: .env sets $key=$pinned, but this release uses $release." >&2
  if [ "$key" = "POSTGRESQL_DOCKER_VERSION" ] && [ "${pinned%%.*}" != "${release%%.*}" ]; then
    echo "   Keep the line: PostgreSQL ${release%%.*} cannot read the data of PostgreSQL ${pinned%%.*}. To move, back up" >&2
    echo "   the database (see Back up PostgreSQL in deploy/PRODUCTION.md), remove the line and restore it." >&2
  else
    echo "   Remove the line from .env to get the version of the release." >&2
  fi
done

# Throttling (3g, 4g, cable, wifi) needs the ifb kernel module on Linux. Without
# it, the tests run without the connectivity that the user chose.
if [ "$MODE" != "server" ] && [ "$(uname -s)" = "Linux" ] && [ ! -d /sys/module/ifb ] && ! grep -qE '^LOCATION_CONNECTIVITY="?native"?$' .env; then
  echo "Warning: the ifb kernel module is not loaded, so tests cannot use 3g, 4g, cable or wifi. Load it now and at every boot:" >&2
  echo "   sudo modprobe ifb numifbs=1" >&2
  echo "   echo ifb | sudo tee /etc/modules-load.d/ifb.conf" >&2
fi

if { [ "$MODE" = "server" ] || [ "$MODE" = "testrunner" ]; } && ! has_queue_secret; then
  echo "Warning: QUEUE_SECRET is not set, so the testrunners run every test in Redis, also tests that did not come from the server." >&2
  echo "   Make one with: openssl rand -hex 24" >&2
  echo "   Put the same value in .env on the server and on every testrunner, the server first, and run update.sh again." >&2
fi

if [ -n "$VERSION" ]; then
  # The release sets the versions, so .env has them only when you pin one
  set_env SITESPEED_IO_SERVER_VERSION "$VERSION"
  set_env SITESPEED_IO_TESTRUNNER_VERSION "$VERSION"
  echo "Pinned server/testrunner versions to $VERSION in .env"
fi

if [ "$NO_START" -eq 1 ]; then
  echo ">> --no-start: .env is ready, containers not started."
  exit 0
fi

# Compose names the project after the folder of the compose file, so the
# production modes share one project. "up --remove-orphans" then removes the
# containers of another mode: --mode testrunner on the server machine
# removed the server, Redis and PostgreSQL.
PROJECT="$(docker compose "${COMPOSE_FILES[@]}" config --no-interpolate | sed -n 's/^name: //p')"
SERVICES="$(docker compose "${COMPOSE_FILES[@]}" config --no-interpolate --services)"
OTHERS="$(docker ps -a --filter "label=com.docker.compose.project=$PROJECT" --format '{{.Label "com.docker.compose.service"}}' | sort -u | grep -vxF "$SERVICES" || true)"
if [ -n "$OTHERS" ]; then
  echo "Error: the containers of project $PROJECT also run ${OTHERS//$'\n'/, }, which --mode $MODE does not run." >&2
  echo "   This update would remove them. Run update.sh in the folder and with the --mode that started them." >&2
  echo "   If you change the mode of this machine on purpose, remove them first:" >&2
  echo "     docker compose -p $PROJECT rm --stop --force ${OTHERS//$'\n'/ }" >&2
  exit 1
fi

echo ">> Pulling images (mode=$MODE)…"
docker compose "${COMPOSE_FILES[@]}" pull

# The testrunner starts the sitespeed.io container itself, so compose does not
# pull it. Without this, the first image that was pulled stays forever.
if [ "$MODE" != "server" ]; then
  SITESPEED_IO_CONTAINER="$(grep -m1 '^SITESPEED_IO_CONTAINER=' .env | cut -d= -f2- | tr -d '"' || true)"
  SITESPEED_IO_CONTAINER="${SITESPEED_IO_CONTAINER:-$(release_default SITESPEED_IO_CONTAINER)}"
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

# The server reads server.local.yaml only when it starts, and compose does
# not see a change in a mounted file
if [ -e server.local.yaml ]; then
  SERVER_LOCAL_YAML_CHECKSUM="$(cksum < server.local.yaml | cut -d' ' -f1)"
  export SERVER_LOCAL_YAML_CHECKSUM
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

# The images follow the major version, so a pull before the release has
# published its images gets the previous release, and nothing tells you.
for service in sitespeed.io-server sitespeed.io-testrunner; do
  grep -qxF "$service" <<< "$SERVICES" || continue
  folder="${service#sitespeed.io-}"
  key="SITESPEED_IO_$(tr '[:lower:]' '[:upper:]' <<< "$folder")_VERSION"
  expected="$(grep -m1 "^$key=" .env | cut -d= -f2- | tr -d '"' || true)"
  source=".env pins"
  if ! [[ "$expected" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
    expected="$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$folder/package.json")"
    source="this checkout is"
  fi
  running="$(docker compose "${COMPOSE_FILES[@]}" exec -T "$service" node -p "require('./package.json').version" 2>/dev/null || true)"
  if [ -z "$running" ]; then
    echo "Warning: could not read the version of $service. Check that it runs: docker compose ${COMPOSE_FILES[*]} ps" >&2
  elif [ "$running" != "$expected" ]; then
    echo "Warning: $service runs $running, but $source $expected." >&2
    echo "   The images of a new release are published some minutes after the release. Run update.sh again later." >&2
  else
    echo ">> $service runs $running"
  fi
done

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
elif [ "$INSTALL" -eq 1 ] && [ "$MODE" = "server" ]; then
  cat <<EOF

================================================================
 The onlinetest server is installed for https://${DOMAIN}/
 Next:
 1. Let your reverse proxy send https://${DOMAIN}/ to port 3000 and
    /sitespeedio/ to port 9000 (deploy/PRODUCTION.md has examples).
 2. On each testrunner machine, put the lines that this prints in .env:
      ./deploy/update.sh --mode server --testrunner-env
    and run ./deploy/update.sh --mode testrunner there.
 3. Open Redis (6379) and SeaweedFS (9000) only to your testrunners.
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
