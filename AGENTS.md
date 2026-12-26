# onlinetest: AI agent guidance

onlinetest is a web GUI and an API that send sitespeed.io tests to your own test machines. It has a server (Express, the web GUI and the API), one or more testrunners that run the tests in the sitespeed.io Docker image, Redis that sends the tests to the testrunners, PostgreSQL that keeps the test history, and a storage for the result pages (SeaweedFS by default).

This file has two parts: how to deploy onlinetest for a user, and how to change the code. The user documentation is at <https://www.sitespeed.io/documentation/onlinetest/>, the production guide is [deploy/PRODUCTION.md](deploy/PRODUCTION.md), and [.env.example](.env.example) documents each setting.

## Deploy onlinetest

### Choose the setup

- **Try it on your own machine:** `./deploy/update.sh --mode local`. Open <http://127.0.0.1:3000>.
- **One server:** `./deploy/update.sh --domain example.com`. Everything runs on one machine, and Caddy gets the HTTPS certificate. The DNS of the domain must point to the machine before you start.
- **Many servers:** the server machine runs `./deploy/update.sh --mode server --domain example.com`, and each testrunner machine runs `./deploy/update.sh --mode testrunner`. Use this when the metrics must be stable: a test then does not share the CPU with the server or with other tests.

### Rules that break an install when you forget them

- **Check out a release tag** (`git checkout vX.Y.Z`), not `main`. `update.sh` does not run `git pull`; to update, fetch the new tag, check it out and run `update.sh` again.
- **Always give the `--mode` of the machine.** Without `--mode`, `update.sh` uses `all-in-one`, and on a testrunner machine it then starts a second server, Redis and PostgreSQL.
- **Never write `.env` by hand from scratch.** The first run of `update.sh` creates it with generated passwords, an API key and `QUEUE_SECRET`. A testrunner machine needs only the lines that `./deploy/update.sh --mode server --testrunner-env` prints on the server machine, with `SERVER_ADDRESS` set to the server machine and a `LOCATION_NAME`. Never commit or paste `.env`: it has the passwords.
- **`QUEUE_SECRET` must be the same on the server and on every testrunner.** The server signs each test and the testrunners run only signed tests. Add a new secret to the server first: a testrunner with the secret skips every test from a server without it.
- **Limit what the web GUI can test.** `.env.example` has `VALID_TEST_DOMAINS=.*`, which allows every site. On a server that other people can open, set it to a list of domains (`example.com,mysite.org`, which also allows the subdomains) or a regular expression for the host name. The API is not checked against it, so keep the API key secret.
- **Block Redis (6379) and SeaweedFS (9000) for everyone except the testrunners.** Anyone who can use Redis can add tests that skip the checks in the server. Never publish the other SeaweedFS ports (9333, 8080, 8888): they have no authentication. When all testrunners run on the server machine, use `REDIS_PUBLISH=127.0.0.1:6379`. Docker ports skip `ufw`, so a firewall rule must go in the `DOCKER-USER` chain.
- **Block `/metrics` in the reverse proxy** on a public server. Caddy in the one-server setup does it already.
- **Load the `ifb` kernel module on Linux testrunners** (`sudo modprobe ifb numifbs=1`, and `/etc/modules-load.d/` for each boot). Without it, the tests run without the 3g, 4g, cable or wifi connectivity that the user chose. Docker on macOS cannot throttle, so `--mode local` sets `LOCATION_CONNECTIVITY=native` there.

### Where the settings go

- `.env`: passwords, keys and what differs per machine. `server.local.yaml` (made by `update.sh`): the other server settings, for example the texts on the start page and the settings per location. A setting in `.env` wins over `server.local.yaml`. Keep `VALID_TEST_DOMAINS` in `.env`.
- Each key in [server/config/server.yaml](server/config/server.yaml) can be set in `.env` as its path in upper case with `_` between the parts: `html.useLighthouse` is `HTML_USELIGHTHOUSE`.
- sitespeed.io settings that belong to a test machine (where it uploads results, Graphite and its password) go in a sitespeed.io configuration file on the testrunner (`SITESPEEDIO_CONFIG_FILE`, and `SITESPEEDIO_API_CONFIG_FILE` for tests from the API), mounted with `DOCKER_EXTRAPARAMETERS`. Those secrets then never go through Redis.
- After a change in `.env` or `server.local.yaml`, run `update.sh` with the mode of the machine again.

### Versions

- The release sets the versions of Redis, PostgreSQL and SeaweedFS in the compose files.
- The server and the testrunner images follow the major version (`sitespeedio/server:8` for 8.x), and the sitespeed.io image that runs the tests follows its major version (`sitespeedio/sitespeed.io:44`). So each `update.sh` gets the newest release of that major, also when you check out an older tag. To pin or roll back, use `./deploy/update.sh --mode <mode> --version X.Y.Z`, and `SITESPEED_IO_CONTAINER` in `.env` for sitespeed.io.
- Update the server first, then each testrunner. A testrunner can be updated while it runs a test: it finishes the test first (up to `TESTRUNNER_STOP_GRACE_PERIOD`, 65 minutes by default).
- Before a new major version, back up PostgreSQL and read the upgrade notes in [deploy/PRODUCTION.md](deploy/PRODUCTION.md#upgrading-to-a-new-major-version).

### Check the install

Open the site, run a test, open the result page, and check that `/admin` asks for a password. With many servers, the admin page lists each connected testrunner. `docker compose logs` shows the logs.

### online.sitespeed.io is not a template

[online.sitespeed.io](https://online.sitespeed.io) is our own public server. It runs the `main` branch and a nightly build of sitespeed.io, and its settings (the allowed sites, three runs per test, results kept for 7 days, an issue form to ask for a site) are for a public test server. Do not copy them as defaults, and do not use the `add-domain.yml` issue template of this repository for another server: point `HTML_DOMAINREQUESTURL` at your own page.

## Change the code

### Layout

- `server/`: the web GUI and the API. `src/` (routes, middleware, queue, database), `views/` (pug), `public/` (CSS, JavaScript and images), `locales/` (texts), `config/server.yaml` (all settings and their defaults), `database/` (setup and migrations).
- `testrunner/`: takes tests from Redis and runs them in Docker or with a local sitespeed.io. `config/testrunner.yaml` has its settings.
- `deploy/`: `update.sh`, the production compose files, the Caddyfile and the production guide. `docker-compose.*.yml` in the root are the local setup, `standalone/` runs the server and the testrunner with Node.js and the dependencies in Docker.
- `test/`: the scripts and configuration that the CI workflows use. There are no unit tests: CI starts the whole setup and adds tests through the web GUI and the API.

### Lint

Install each package from its own lock file, then lint it: `npm ci --prefix server && npm run lint --prefix server` (ESLint and pug-lint), and the same for `testrunner`. A `node_modules` from another checkout can have other rule versions and miss errors that CI finds. Node.js 24 or later.

### Things that are easy to get wrong

- **A new server setting** goes in `server/config/server.yaml` with a comment, and in `.env.example` when users change it per machine. Its `.env` name comes from the key path automatically.
- **A new testrunner setting from the environment** must also be added to `ENV_LIST` in `testrunner/src/config.js`: the testrunner reads only the names in that list.
- **Test a configuration change with the files that `update.sh` writes,** for example a `server.local.yaml` with only comments, and with an empty file. Release 7.10.0 crash-looped on a file with only comments.
- **Texts** go in `server/locales/en.json`. Other languages fall back to English, so a new key needs no translation.
- **The web GUI has two designs.** A style change goes in both `server/public/css/extra-console.css` and `extra-memphis.css`. Check both, and the light and dark mode of `console`.
- **Options that can run code or change the browser** are removed from the command line options in two lists: `server/src/static/index.js` and `testrunner/src/utility.js`. Change both.
- **`validTestDomains` is a list of domains or a regular expression** (`isAllowedDomain` in `server/src/util/locations.js`). A value with only domains is a list. It is checked only for tests from the web GUI.
- **Result pages can hold a user's own HTML and JavaScript** (scripting tests), so they are served from another domain with a sandbox Content Security Policy. Do not serve them from the domain of the server.
- **A database change** is a new numbered SQL file in `server/database/migrations/` that the previous release can run against, and the same change in `server/database/setup/setup.sql`.
- `server/public/sitespeed-help.json` is generated by the sitespeed.io release (`./release.sh sync-onlinetest` in sitespeed.io). Do not edit it by hand.

### Changes for users

- A user-facing change also updates the documentation in the sitespeed.io repository (`docs/documentation/onlinetest/`) and, for a new setting, `.env.example`.
- Do not change `CHANGELOG.md` or the versions: the maintainer writes the changelog and runs `release.sh`. Put the reason for the change in the pull request, so it can go in the changelog. The changelog only has *Added* and *Fixed*, and an entry says when users must update the server or the testrunner.
