#!/bin/bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -d "${ROOT_DIR}/server" ] || [ ! -d "${ROOT_DIR}/testrunner" ]; then
  echo "Run this script from the repository root."
  exit 1
fi

if [ -z "$1" ]; then
  echo "Usage: ./release.sh <version>"
  exit 1
fi

VERSION="$1"

if ! [[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-.+)?$ ]]; then
  echo "Version must be semver (e.g. 1.2.3)"
  exit 1
fi

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "Working tree is not clean."
  exit 1
fi

CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$CURRENT_BRANCH" != "main" ]; then
  echo "Releases must be cut from main (current: $CURRENT_BRANCH)."
  exit 1
fi

# The compose files pull the images of one major version, so each update
# gets the newest release of that major. Set it to the major version of this
# release, also in .env.example. Pre-releases keep the current version.
COMPOSE_FILES=(docker-compose.server.yml docker-compose.testrunner.yml deploy/docker-compose.production.yml deploy/docker-compose.production-server.yml deploy/docker-compose.production-testrunner.yml)
if [[ "$VERSION" != *-* ]]; then
  MAJOR="${VERSION%%.*}"
  cd "${ROOT_DIR}"
  sed -i.bak -E "s/(SITESPEED_IO_(SERVER|TESTRUNNER)_VERSION:-)[0-9]+\}/\1${MAJOR}}/" "${COMPOSE_FILES[@]}"
  sed -i.bak -E "s/^(# )?(SITESPEED_IO_(SERVER|TESTRUNNER)_VERSION=)[0-9]+$/\1\2${MAJOR}/" .env.example
  for file in "${COMPOSE_FILES[@]}" .env.example; do
    rm "$file.bak"
    if ! grep -qE "SITESPEED_IO_[A-Z]+_VERSION(:-${MAJOR}\}|=${MAJOR}$)" "$file"; then
      echo "Could not set the major version ${MAJOR} in $file."
      exit 1
    fi
  done
fi

# The tag starts .github/workflows/publish-npm-release.yml, which publishes
# the packages with provenance
echo "Releasing server version $VERSION"
cd "${ROOT_DIR}/server"
npm version "$VERSION" --no-git-tag-version

echo "Releasing testrunner version $VERSION"
cd "${ROOT_DIR}/testrunner"
npm version "$VERSION" --no-git-tag-version

cd "${ROOT_DIR}"

sed -i.bak \
  -e "s/^softwareVersion: .*/softwareVersion: \"${VERSION}\"/" \
  -e "s/^releaseDate: .*/releaseDate: \"$(date -u +%Y-%m-%d)\"/" \
  publiccode.yml
rm publiccode.yml.bak

git add server/package.json server/package-lock.json testrunner/package.json testrunner/package-lock.json .env.example publiccode.yml "${COMPOSE_FILES[@]}"
git commit -m "Release v$VERSION"
git push

VERSION_TAG="v${VERSION}"

git tag -a "$VERSION_TAG" -m "Release $VERSION_TAG"
git push --follow-tags

open "https://github.com/sitespeedio/onlinetest/releases/new?tag=${VERSION_TAG}&title=Release%20${VERSION_TAG}&draft=true"