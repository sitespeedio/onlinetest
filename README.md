[![Lint](https://github.com/sitespeedio/onlinetest/actions/workflows/lint.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/lint.yml)
[![API (Docker)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-api-local-linux.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-api-local-linux.yml)
[![GUI (Docker)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-gui.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-gui.yml)

[Documentation](https://www.sitespeed.io/documentation/onlinetest/) | [Try it online](https://online.sitespeed.io) | [Changelog](CHANGELOG.md) | [sitespeed.io](https://www.sitespeed.io/)

# Onlinetest: run sitespeed.io as your own online service

Onlinetest is a web GUI and an API that send [sitespeed.io](https://www.sitespeed.io/) tests to your own test machines. Add a test in the browser or from the sitespeed.io command line, follow it while it runs, and get the full sitespeed.io result page. Search all tests and compare two of them.

![The start page](img/startscreen.png)

* Test in Chrome, Firefox and Edge, on desktop, as an emulated phone or on Android phones, with different connectivity.
* Run testrunners in many places, and let users choose the location.
* Test against a [WebPageReplay](https://www.sitespeed.io/documentation/onlinetest/#test-against-a-recording-webpagereplay) recording of the page, for more stable metrics.
* Limit which web sites users can test, and give each API user a key of their own.
* Prometheus metrics and a Grafana dashboard to monitor the server and the testrunners.

**Read the [documentation](https://www.sitespeed.io/documentation/onlinetest/)** for how to set it up, configure and update it.

## Try it

Test on [online.sitespeed.io](https://online.sitespeed.io), our own server. It runs the newest, not yet released sitespeed.io, and it can only test [the sites that we have added](https://www.sitespeed.io/documentation/onlinetest/online-sitespeed-io/).

Or run it on your own machine. You need Docker on Linux or macOS:

```bash
git clone https://github.com/sitespeedio/onlinetest.git
cd onlinetest
./deploy/update.sh --mode local
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) and run your first test. The script creates `.env` with generated passwords and an API key, and shows the command to add a test from the command line:

```bash
sitespeed.io --api.hostname 127.0.0.1 --api.location default --api.key YOUR_API_KEY https://www.sitespeed.io
```

## Deploy on a server

Check out a [release tag](https://github.com/sitespeedio/onlinetest/releases), not `main`, and run `./deploy/update.sh`:

* **One server:** `./deploy/update.sh --domain example.com`. Everything runs on one machine, and Caddy gets the HTTPS certificate.
* **Many servers:** `./deploy/update.sh --mode server --domain example.com` on the server, and `./deploy/update.sh --mode testrunner` on each test machine. A test then does not share the CPU with the server or with other tests.

Read [Deploy on a server](https://www.sitespeed.io/documentation/onlinetest/#deploy-on-a-server) and the [checklist for production](https://www.sitespeed.io/documentation/onlinetest/#checklist-for-production) before you open the server to others. The [production guide](deploy/PRODUCTION.md) has reverse proxy examples, backups and upgrades.

On a public server you can ask users to sign in with GitHub, Google or another provider before they add tests, see [Ask users to sign in](deploy/PRODUCTION.md#ask-users-to-sign-in).

## Development

Run Redis, PostgreSQL and SeaweedFS in Docker, and the server and the testrunner with Node.js 24 or later:

```bash
cp .env.example.local .env
docker compose -f docker-compose.dependencies.yml -f standalone/docker-compose.dependencies.standalone.yml up -d
npm install --prefix server && npm start --prefix server
npm install --prefix testrunner && npm start --prefix testrunner
```

Lint with `npm run lint --prefix server` and `npm run lint --prefix testrunner`. There are no unit tests: the CI workflows start the whole setup and add tests through the web GUI and the API. [AGENTS.md](AGENTS.md) lists the things that are easy to get wrong.

## Support

We pay for online.sitespeed.io ourselves. Help us on [Open Collective](https://opencollective.com/sitespeedio), or [support a test location](https://www.sitespeed.io/sponsor/#support-a-test-location).

## License

[AGPL-3.0](LICENSE)
