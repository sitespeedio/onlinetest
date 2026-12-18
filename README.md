[![Lint](https://github.com/sitespeedio/onlinetest/actions/workflows/lint.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/lint.yml)
[![API (Node.js)](https://github.com/sitespeedio/onlinetest/actions/workflows/api.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/api.yml)
[![GUI URL (Node.js)](https://github.com/sitespeedio/onlinetest/actions/workflows/nodejs-gui.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/nodejs-gui.yml)
[![GUI Scripting (Node.js)](https://github.com/sitespeedio/onlinetest/actions/workflows/nodejs-gui-scripting-.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/nodejs-gui-scripting-.yml)
[![API (Docker)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-api-local-linux.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-api-local-linux.yml)
[![GUI URL (Docker)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-gui.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-gui.yml)
[![GUI Scripting (Docker)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-gui-scripting.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker-gui-scripting.yml)
[![Docker Testrunner](https://github.com/sitespeedio/onlinetest/actions/workflows/docker.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/docker.yml)
[![Production Deploy](https://github.com/sitespeedio/onlinetest/actions/workflows/deploy-production.yml/badge.svg)](https://github.com/sitespeedio/onlinetest/actions/workflows/deploy-production.yml)

[Website](https://www.sitespeed.io/) | [Documentation](https://www.sitespeed.io/documentation/onlinetest/) | [Changelog](https://github.com/sitespeedio/onlinetest/blob/main/CHANGELOG.md)

# Onlinetest - deploy your own version of sitespeed.io online.

Set up your own online version of sitespeed.io. You get:

* **A server with GUI and API**:
   - Add tests using a HTML frontend (you can style the frontend using your own CSS)
   ![Start screen](https://raw.githubusercontent.com/sitespeedio/onlinetest/refs/heads/main/img/startscreen.png)
   - Add tests using [the command line](https://www.sitespeed.io/documentation/onlinetest/#using-the-api) (using `sitespeed.io --api.hostname my.host.com --api.location default --api.key YOUR_SECRET_KEY https://www.sitespeed.io`)

* **Test Runners**:
   - Run your tests on different platforms: desktop, emulated mobile and Android.

* **Search Functionality**:
   - Easily find the results of your tests.
      ![Search screen](https://raw.githubusercontent.com/sitespeedio/onlinetest/refs/heads/main/img/search.png)

## Try it on online.sitespeed.io

You can try onlinetest at [online.sitespeed.io](https://online.sitespeed.io). It is our own server, and it runs the newest, not yet released version of sitespeed.io (the `main` branch, updated every night), so it is also where new features are tested before a release.

The server has limits, because anyone can use it:

* **You can only test pages on the web sites that we have added.** The start page lists them under *Which sites can I test?*, and you can [ask us to add your site](https://github.com/sitespeedio/onlinetest/issues/new?template=add-domain.yml). A server that tests any URL can be used to send traffic to web sites that did not ask for it, and that traffic comes from our server.
* **A test has at most 3 runs.** One testrunner runs one test at a time, so a long test makes everyone else wait.
* **Scripting tests and command line options are turned off.** A script runs Node.js code on the testrunner, and command line options can make it open URLs that it is not allowed to test.
* **The API needs an API key.**
* **Results are kept for 7 days.**

To test any web site, as often as you want, set up your own server with the steps below. Then you decide which pages you can test and how long you keep the results. The server is paid for by the people and companies that support us on [Open Collective](https://opencollective.com/sitespeedio).

## Quick setup on your local machine (using Docker)

Follow these steps to quickly set up and run the online version of sitespeed.io on your local Linux or Mac OS machine. Make sure you have [Docker](https://www.docker.com) and [docker compose](https://docs.docker.com/compose/) installed. The default Docker compose setup uses one Docker network and only opens the ports that are needed.

1. **Clone the repository:**

    ```bash
    git clone https://github.com/sitespeedio/onlinetest.git
    ```

2. **Navigate to the project directory:**

    ```bash
    cd onlinetest
    ```
3. **Start the Docker containers (Redis/PostgreSQL/SeaweedFS/sitespeed.io server and testrunner):**

    ```bash
    ./deploy/update.sh --mode local
    ```

    The first time, the script creates `.env` with generated passwords and an API key. It pulls all images, including the sitespeed.io image that runs the tests, so the first test does not wait for a large download. When it is done, it shows the command to add a test with your API key. Run the same command to update. `docker compose logs` and `docker compose down` work without any `-f` flags.

Now you can open your web browser and navigate to [http://127.0.0.1:3000](http://127.0.0.1:3000) to run your first test.

If you want to do it by hand, run `cp .env.example .env`, change the `CHANGE_ME` values, and start with `docker compose -f docker-compose.dependencies.yml -f docker-compose.server.yml -f docker-compose.testrunner.yml up`.

If you are on Linux you need to run `sudo modprobe ifb numifbs=1` to be able to set different connectivities inside of Docker. On Mac you can only run native connectivity when you run inside of Docker, so `./deploy/update.sh --mode local` sets `LOCATION_CONNECTIVITY=native` there and the web GUI offers only native.

To deploy on a server you should check the [production setup](deploy/PRODUCTION.md).

## Using the API (CLI)

You can use your existing sitespeed.io installation to add tests to the server via the command line. This is useful for integrating with CI/CD pipelines or scripting test runs.

```bash
# Run a desktop test
sitespeed.io --api.hostname 127.0.0.1 --api.location default --api.key YOUR_SECRET_KEY --api.testType desktop https://www.sitespeed.io

# Run with Firefox and 5 iterations
sitespeed.io --api.hostname 127.0.0.1 --api.location default --api.key YOUR_SECRET_KEY --api.testType desktop -b firefox -n 5 https://www.sitespeed.io

# Emulated mobile test
sitespeed.io --api.hostname 127.0.0.1 --api.location default --api.key YOUR_SECRET_KEY --api.testType emulatedMobile https://www.sitespeed.io

# Add a label to identify your test
sitespeed.io --api.hostname 127.0.0.1 --api.location default --api.key YOUR_SECRET_KEY --api.testType desktop --api.label "Before release" https://www.sitespeed.io

# Set priority (1 = highest, default is 10)
sitespeed.io --api.hostname 127.0.0.1 --api.location default --api.key YOUR_SECRET_KEY --api.testType desktop --api.priority 1 https://www.sitespeed.io
```

The required parameters are:
* `--api.hostname` — the hostname of your server, without `http://`. The port is 3000 by default. If the server uses HTTPS, add `--api.port 443`.
* `--api.location` — the testrunner location name (e.g. `default`)
* `--api.key` — the key configured on the server (see [Secure the API with a key](#secure-the-api-with-a-key))

`--api.testType` (`desktop`, `emulatedMobile` or `android`) is optional. Without it, sitespeed.io sets the type from your options: `--mobile` is `emulatedMobile`, `--android` is `android`, and else it is `desktop`.

You can pass any normal sitespeed.io flags (like `-b`, `-n`, `--slug`, `--browsertime.*`, etc.) and they will be forwarded to the test runner.

### API endpoints

The server exposes a REST API that the CLI uses under the hood. You can also call it directly:

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/` | API version info |
| GET | `/api/testRunners` | List available test runners and their configurations |
| GET | `/api/status/:testId` | Get test status (`waiting`, `active`, `completed`, or `failed`) |
| GET | `/api/har/:testId` | Get the HAR file for a completed test |
| GET | `/api/result/:testId` | Get the browsertime result for a completed test |
| POST | `/api/add` | Add a new test (used by the sitespeed.io CLI) |

## Configuration

The **[.env.example](https://github.com/sitespeedio/onlinetest/blob/main/.env.example)** has the configuration that you usually need to change/configure between different environments. If you use the .env file, it will automatically be picked up.

Keep passwords, keys and what differs per machine in `.env`. Put your other server settings, for example the texts on the start page, the limits, the theme and the [settings per location](#settings-per-location-and-supporters), in `server.local.yaml` in the root of the project, in the same format as the [server configuration](https://github.com/sitespeedio/onlinetest/blob/main/server/config/server.yaml). It overrides the defaults, and updates do not change it; `./deploy/update.sh` makes it on the first run. A setting in `.env` wins over `server.local.yaml`, so remove it from `.env` when you move it. `VALID_TEST_DOMAINS` stays in `.env`: the Docker setup gives it to the server.

```yaml
html:
  intro: 'Test pages on example.com. <a href="https://example.com/">Read more</a>.'
maxQueueSize: 30
```

You can configure everything that you are used to configure with sitespeed.io + more. The server and the testrunner takes `--config /path/to/file`. Default [server configuration](https://github.com/sitespeedio/onlinetest/blob/main/server/config/server.yaml) and [testrunner configuration](https://github.com/sitespeedio/onlinetest/blob/main/testrunner/config/testrunner.yaml).

### Change which pages/URLs you can test
There's a regular expression that validates the domain of the URL that you want to test. You can use this to make sure a public instance only can tests pages on your web sites. Tests added through the API are not checked, because the API key already gives full control of the test.

```VALID_TEST_DOMAINS=".*"```

### Update sitespeed.io version
By default latest major release of sitespeed.io is configured, it looks like this in the **.env** file:
`SITESPEED_IO_CONTAINER="sitespeedio/sitespeed.io:44"`

When 45 is released you just switch to:
`SITESPEED_IO_CONTAINER="sitespeedio/sitespeed.io:45"`

To get latest version of 44 you need to periodically pull down the version:
```docker pull sitespeedio/sitespeed.io:44```

If you want to run a specific version, you can pin the version to a specific version:
`SITESPEED_IO_CONTAINER="sitespeedio/sitespeed.io:44.0.0"`

#### Access the result
Running on your own machine the result is served from localhost. If you deploy on a server you want to change that:

```RESULT_BASE_URL="http://127.0.0.1:9000/sitespeedio"```

By default the result is served by [SeaweedFS](https://github.com/seaweedfs/seaweedfs) on port 9000. If you serve the result on the URL `https://sitespeed.domain.com` you change your result base to: ```RESULT_BASE_URL="https://sitespeed.domain.com/sitespeedio"```

#### Update server and testrunner
You can configure which version of the server and the testrunner you want to use. You can either use latest stable version or specify a specific tag. In the *.env* file you configure which Docker tag to use.

```
SITESPEED_IO_SERVER_VERSION=7
SITESPEED_IO_TESTRUNNER_VERSION=7
```

### Secure the API with a key
The API only accepts new tests when the server has an API key. Without a key, `POST /api/add` returns 403. The web GUI works with or without a key. Set the key in your server configuration file:

```yaml
api:
  key: YOUR_SECRET_KEY
```

Or set `API_KEY` in your `.env` file. Then pass the key when adding tests: `--api.key YOUR_SECRET_KEY`.

To give some users access to the API, give each user a key of their own. Then you can stop one user without changing the key for everyone. In the configuration file:

```yaml
api:
  keys:
    alice: ALICES_SECRET_KEY
    bob: BOBS_SECRET_KEY
```

Or in `.env`, one line for each user: `API_KEYS_ALICE=ALICES_SECRET_KEY`. The name cannot have an underscore, because `.env` uses it to split the name. The server logs which key added each test. `API_KEY` keeps working next to them.

### Different settings for API tests
Every test extends the sitespeed.io configuration file in `sitespeedioConfigFile` in the [testrunner configuration](https://github.com/sitespeedio/onlinetest/blob/main/testrunner/config/testrunner.yaml). Set `sitespeedioApiConfigFile` to use another file for tests added through the API. Then you can, for example, send the metrics from your own scheduled tests to Graphite, and keep the tests from the web GUI out of Graphite. The secrets stay in the file on the testrunner and are not sent through the API. A re-run from the web GUI is a web GUI test, also when the first test came from the API.

### Localization
The GUI is available in multiple languages. Set the locale in your `.env` file:

```LOCALIZATION_LOCALE=en```

Available locales: `ar`, `bn`, `de`, `en`, `es`, `fr`, `hi`, `pt`, `ru`, `ur`, `zh-CN`.

### Customization
You can customize the look and feel of the GUI and enable/disable features in the [server configuration](https://github.com/sitespeedio/onlinetest/blob/main/server/config/server.yaml):

* **Custom CSS** — override the default styles with your own CSS file
* **Custom logo** — replace the default logo
* **Disable GUI** — set `disableGUI: true` to run in API-only mode
* **Disable search** — set `disableSearchGUI: true`
* **Disable scripting tests** — set `disableScripting: true` (or `DISABLESCRIPTING=true` in `.env`) to turn them off everywhere. By default (`disableScripting: gui`) they are off in the web GUI, so only API calls with the API key can add them, because a scripting test runs Node.js code on the testrunner. Set `disableScripting: false` (or `DISABLESCRIPTING=false`) to turn on scripting in the web GUI when you trust everyone who can open it.
* **Basic auth** — protect the GUI with a login/password
* **Data retention** — once a day the server removes tests older than `retention.days` (30 by default) from PostgreSQL. See [Data retention](deploy/PRODUCTION.md#data-retention)
* **Lighthouse** — enable the Lighthouse integration with `html.useLighthouse: true` - also need the +1 container
* **Tips while a test runs** — the page of a running test shows a performance tip and another one every 15 seconds. The tips are in [server/config/tips.yaml](server/config/tips.yaml): add a line to add a tip.

See the [full documentation](https://www.sitespeed.io/documentation/onlinetest/) for details on each option.

### Admin panel
The admin panel is available at `/admin/` and lets you view queue sizes and empty queues. It is protected by its own basic auth, configured in `.env`:

```
ADMIN_BASICAUTH_LOGIN=admin
ADMIN_BASICAUTH_PASSWORD=CHANGE_ME_ADMIN_PASSWORD
```

### Multiple locations
You can run test runners on different machines, each with a unique `location.name` in the [testrunner configuration](https://github.com/sitespeedio/onlinetest/blob/main/testrunner/config/testrunner.yaml). The server automatically aggregates all connected runners and shows their locations in the GUI. This is useful for testing from different geographic locations or on different device types (desktop, mobile, Android). See [PRODUCTION.md](deploy/PRODUCTION.md) for multi-server setup details.

### Replay (WebPageReplay)
The *Replay* tab lets a user run a test against a [WebPageReplay](https://www.sitespeed.io/documentation/sitespeed.io/webpagereplay/) recording of the page: the testrunner first records the page, and then runs every iteration against the recording, so the network and the servers of the site are not part of the test, and the runs usually differ less from each other. The replay uses the connectivity from the Settings tab (native, cable, 4g or 3g), which sets the latency, and on Linux the download speed, between the browser and the recording; native adds no latency. Only testrunners that use Docker (and Android phones) can replay; for other testrunners the tab says so. The search shows a *replay* tag for these tests. Set `html.useWebPageReplay: false` in `server.local.yaml` to hide the tab.

A test from the API replays when you add `--webpagereplay` to your sitespeed.io command. On a testrunner with Docker it uses the connectivity of the test in the same way: `-c 3g` (native, wifi, cable, 4g or 3g), or `-c custom --latency 120` (and `--downstreamKbps 2000` for the download speed on Linux) for your own values. Without one of these, the replay adds 100 ms latency.

```bash
sitespeed.io --api.hostname my.server.com --api.key MY_KEY --api.location default --webpagereplay -c custom --latency 120 https://www.sitespeed.io
```

### Settings per location and supporters
A location can have its own settings in `locations` in `server.local.yaml` (see the example in `server/config/server.yaml`), or in `.env` like every other setting, for example `LOCATIONS_FRANKFURT_MAXQUEUESIZE=20`: the domains that the web GUI can test there (`validTestDomains`), how many tests can wait in its queue (`maxQueueSize`), and a `supporter` with a name, a link, a logo and a text. Use it for example when a company pays for a server: its location can test more sites, and the start page shows the supporter when a user chooses the location, as does the page of a running test. A location without settings uses the settings of the server. Serve the logo from your own server, for example from `html.extras`, so that the browsers of your users do not ask the supporter for it.

### Monitor the server
The server has Prometheus metrics at `/metrics`: the connected testrunners per location, the waiting and running tests, the added, completed and failed tests, how long tests wait in the queue and how long they run, the CPU, memory and disk of the testrunner machines, the versions of the server, the testrunners and their sitespeed.io image, HTTP and database response times, and the memory and CPU of the server. Let Prometheus read them, for example in the Docker network of the server:

```yaml
scrape_configs:
  - job_name: onlinetest
    static_configs:
      - targets: ['sitespeed.io-server:3000']
```

[grafana/onlinetest.json](grafana/onlinetest.json) is a Grafana dashboard for the metrics. Import it in Grafana and choose your Prometheus data source. Alert when `test_runners_connected` is 0 for a location (no testrunner can run its tests) and when `tests_failed_total` grows fast (for example a broken sitespeed.io Docker image).

The dashboard draws a line on every graph when the server restarts and when a testrunner gets a new sitespeed.io image, for example the daily autobuild, so you can see if a change in the numbers came with a new version.

Each testrunner sends the numbers of its machine with its heartbeat every 30 seconds, so you do not need an agent on the testrunner machines. The numbers have the name of the testrunner: set `LOCATION_HOSTNAME` in the `.env` of the testrunner, for example `helsinki-1`. Without it, a testrunner in Docker uses the container ID, which changes on each update.

The metrics of the server cannot show if visitors reach it: nginx, DNS and the HTTPS certificate are outside the server. Let the [Prometheus blackbox exporter](https://github.com/prometheus/blackbox_exporter) load your site in a job whose name starts with `blackbox`, and the *From the outside* section of the dashboard shows if the site answers, how fast, and when the certificate expires.

Everyone who can open the server can read `/metrics`. On a public server, block `/metrics` in your proxy.

## Using Node.js

If you want to run the server and testrunner directly with Node.js (useful for development), you run the dependencies in Docker and the server/testrunner on your host.

1. **Copy the local development environment file:**
    ```bash
    cp .env.example.local .env
    ```

    This file uses `POSTGRESQL_SERVER` (not `POSTGRESQL_HOST`) which is the correct variable name when running the server outside Docker. It also points all service hosts to `127.0.0.1`.

2. **Start the dependencies with exposed ports:**
    ```bash
    docker compose -f docker-compose.dependencies.yml -f standalone/docker-compose.dependencies.standalone.yml up -d
    ```

3. **Install and start the server:**
    ```bash
    npm install --prefix server
    npm start --prefix server
    ```

4. **In another terminal, install and start the testrunner:**
    ```bash
    npm install --prefix testrunner
    npm start --prefix testrunner
    ```

You can also supply your own configuration files:

```bash
npm start --prefix testrunner -- --config path/to/testrunnerfile
npm start --prefix server -- --config path/to/file
```

## What's in the box?

The setup is split into three compose files ([docker-compose.dependencies.yml](https://github.com/sitespeedio/onlinetest/blob/main/docker-compose.dependencies.yml), [docker-compose.server.yml](https://github.com/sitespeedio/onlinetest/blob/main/docker-compose.server.yml), [docker-compose.testrunner.yml](https://github.com/sitespeedio/onlinetest/blob/main/docker-compose.testrunner.yml)). You need:

* **A Message broker**: - A Redis-like data storage/message broker. The default setup uses [Redis](https://www.redis.io) and has also been tested with [Valkey](https://github.com/valkey-io/valkey).

* **A Database**: - [PostgreSQL](https://www.postgresql.org) - the open source database.

* **A Test Result Storage**: - Somewhere to store test results. The default setup uses [SeaweedFS](https://github.com/seaweedfs/seaweedfs), an open source S3-compatible object store, but you can use all the result storages that work with sitespeed.io: S3, Google Cloud Storage or your own storage where you can scp the result.

Additionally, there's a server and one or multiple test runners that run the sitespeed.io tests.

## Keeping the CLI picker in sync

The "command line" tab on the start page has a searchable picker of every sitespeed.io flag, sourced from `server/public/sitespeed-help.json`. The tab is off by default: it says so and links to how to run your own server, and the server ignores options sent from the GUI, because they can make the testrunner open URLs that do not match `validTestDomains`. Turn it on with `allowCommandLine: true` in `server.yaml` (or `ALLOWCOMMANDLINE=true` in `.env`) if you trust everyone who can use the GUI. Regenerate the picker whenever sitespeed.io ships a new version:

```bash
# pipe --help from any sitespeed.io binary you have
sitespeed.io --help | node release/update-cli-help.cjs -

# or, with no install handy, the script will fetch it via npx
node release/update-cli-help.cjs
```

If you cut sitespeed.io releases yourself and have onlinetest checked out as a sibling at `../onlinetest`, sitespeed.io's own `release.sh` will detect it after each release and run this script automatically — just remember to commit the resulting `server/public/sitespeed-help.json`.

## Setup for production
For production deployments (with HTTPS, multi-server setups, and more), see [PRODUCTION.md](deploy/PRODUCTION.md).


## Support
Running servers and testing costs money and you can help support sitespeed.io at [Open Collective](https://opencollective.com/sitespeedio).

## License
[AGPL-3.0 license](LICENSE).
