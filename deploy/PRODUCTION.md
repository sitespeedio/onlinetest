# Production deployment

There are two deployment models:

* **Single-server** — everything runs on one machine with [Caddy](https://caddyserver.com) providing automatic HTTPS via Let's Encrypt. Easy to set up, good for small teams.
* **Multi-server** — the server and dependencies run on one machine, testrunners run on separate dedicated machines. This gives you stable performance metrics since test machines are not shared with other services.

Both models use Docker Compose and the same `.env` configuration.

---

## Single-server deployment (with Caddy)

All services (Redis, PostgreSQL, SeaweedFS, the sitespeed.io server, testrunner, and Caddy) run on the same machine. Only ports 80 and 443 are exposed — Caddy handles TLS termination and proxies traffic to the server and SeaweedFS.

### Steps

1. **Clone the repository and checkout a release tag:**
    ```bash
    git clone https://github.com/sitespeedio/onlinetest.git
    cd onlinetest
    git checkout <release-tag>
    ```

2. **Install and start everything:**
    ```bash
    ./deploy/update.sh --domain yourdomain.com
    ```
    On the first run the script creates `.env` from `.env.example`, generates every `CHANGE_ME` password, and sets `DOMAIN`, `RESULT_BASE_URL` and `SITESPEED.IO_HTML_HOMEURL` from your domain. Then it pulls the images, starts the containers and tails the logs for 10 seconds so first-boot errors land in your terminal. The admin login and password are in `.env`. Add `--no-start` if you want to check `.env` before anything starts.

3. **Restrict which domains can be tested** (important for public-facing instances). Set this in `.env` and run `./deploy/update.sh` again:
    ```
    VALID_TEST_DOMAINS=^(.*\.)?(example\.com|mysite\.org)$
    ```

To update later, check out the new release and run the script again. It pulls the new images, including the sitespeed.io image the testrunner uses, and warns if the new `.env.example` has settings that your `.env` is missing:

    ```bash
    git fetch --tags
    git checkout <new-release-tag>
    ./deploy/update.sh
    ```

If you upgrade from a version where you set the Redis password in `redis-conf/redis.conf`: the password now comes from `REDIS_PASSWORD` in `.env`, so `git checkout redis-conf/redis.conf` before you pull.

Make sure your DNS points `yourdomain.com` to the server's IP. Caddy will automatically obtain a TLS certificate from Let's Encrypt on first request.

### What gets exposed

| Port | Service |
|------|---------|
| 80   | Caddy (HTTP → HTTPS redirect) |
| 443  | Caddy (HTTPS → server + SeaweedFS) |

All other services communicate internally on the `skynet` Docker network. Caddy does not publish the Prometheus metrics at `/metrics`: Prometheus reads them from the server inside the Docker network. A first install with `--domain` also sets `ALLOWLABELEDIT=false`, so visitors cannot change the labels of other people's tests.

### Ask users to sign in

On a public server anyone can add tests. You can ask users to sign in first, with GitHub or any OpenID Connect provider (Google, Microsoft, Okta, Keycloak and others). [oauth2-proxy](https://oauth2-proxy.github.io/oauth2-proxy/) handles the login and Caddy asks it when a user adds, re-runs or changes a test. A user who has not signed in can still open the start page and fill in the form; Analyse then goes to the sign-in page, and the test starts after the sign-in. Results, search and the API (it needs the API key) stay open, so you can still share links to results.

1. **Register an OAuth app** at [GitHub → Settings → Developer settings → OAuth Apps](https://github.com/settings/developers) (use the settings of your organization if it should own the app):
    - Homepage URL: `https://yourdomain.com`
    - Authorization callback URL: `https://yourdomain.com/oauth2/callback`

2. **Add the login settings to `.env`** and run `./deploy/update.sh` again:
    ```
    COMPOSE_PROFILES=login
    OAUTH2_PROXY_CLIENT_ID=<client id of the app>
    OAUTH2_PROXY_CLIENT_SECRET=<client secret of the app>
    OAUTH2_PROXY_COOKIE_SECRET=<output of: openssl rand -hex 16>
    ```

By default every GitHub user can sign in, which is enough to stop anonymous scripts. To let only the members of your GitHub organization in, also set `OAUTH2_PROXY_GITHUB_ORG=your-org`.

GitHub asks each user to give the app access to their email address and to their organization and team memberships (`user:email read:org`, the default of oauth2-proxy). The organizations are necessary only for `OAUTH2_PROXY_GITHUB_ORG`. Without it, set `OAUTH2_PROXY_SCOPE=user:email`, so users do not share their organizations with your server.

The GUI shows who is signed in and has a link to sign out. To limit how many tests one user can add, set `MAXTESTSPERUSERPERHOUR=10` (0, the default, is no limit). The server counts the tests in memory, so a restart starts the count again.

A new GitHub account is free, so a user you block can make a new one. To let only accounts of a minimum age add tests, set `MINGITHUBACCOUNTAGEDAYS=30`. The server asks GitHub when the account was made, with the token of the user that oauth2-proxy gives it, and keeps the answer for a day. If GitHub does not answer, the test is refused and the user can try again later. The check works only with the GitHub login.

To show users only the tests that they added, set `SEARCH_ONLYOWNTESTS=true`. The server saves the user with each test from the web GUI. Search then shows a signed-in user the tests of that user and all tests from the API, for example your monitoring tests. Users who did not sign in see only the tests from the API, and admin shows all tests. A result page stays open for everyone who has its link. Tests from the web GUI that were added before the [migration 003](../server/database/migrations/003-test-owner.sql) have no user, so only admin shows them.

For an OpenID Connect provider, set `OAUTH2_PROXY_PROVIDER=oidc` and `OAUTH2_PROXY_OIDC_ISSUER_URL` (for example `https://accounts.google.com`), and use the client ID and secret from that provider. Use `OAUTH2_PROXY_EMAIL_DOMAINS=example.com` to let only users with an email address at your company in.

To turn the login off, remove `COMPOSE_PROFILES=login` from `.env` and run `./deploy/update.sh` again. Docker Compose does not stop the oauth2-proxy container then, so remove it:
```bash
docker compose --env-file .env -f deploy/docker-compose.production.yml --profile login rm -sf oauth2-proxy
```

#### Login with your own reverse proxy (`--mode server`)

With `--mode server`, `COMPOSE_PROFILES=login` starts oauth2-proxy on `127.0.0.1:4180` (change it with `OAUTH2_PROXY_PUBLISH`), and your reverse proxy asks it when a test is added, like [login/login.caddy](login/login.caddy). Set the same `.env` settings as above, and `DOMAIN` to your domain.

The server trusts the `X-Auth-Request-*` headers to know who signed in, so the reverse proxy must remove them from every request and set them only from the answer of oauth2-proxy. For nginx, with the server on `127.0.0.1:3001` (`SERVER_PUBLISH`):

```nginx
location /oauth2/ {
    proxy_pass http://127.0.0.1:4180;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
}
location = /oauth2/auth {
    internal;
    proxy_pass http://127.0.0.1:4180;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Content-Length "";
    proxy_pass_request_body off;
}
# Only a POST needs a login: the start page stays open. A redirect from a
# form to the login provider is blocked by the CSP, so show the sign-in page.
# The start page sends the test again after the sign-in.
location @notsignedin {
    if ($request_method = POST) {
        return 302 /signin/;
    }
    proxy_set_header Host $host;
    proxy_set_header X-Auth-Request-User "";
    proxy_set_header X-Auth-Request-Email "";
    proxy_set_header X-Auth-Request-Access-Token "";
    proxy_pass http://127.0.0.1:3001;
}
# The start page, add or re-run a test (POST /), change a label (/update)
# and search
location ~ ^/(update|search/?)?$ {
    auth_request /oauth2/auth;
    error_page 401 = @notsignedin;
    auth_request_set $auth_user $upstream_http_x_auth_request_user;
    auth_request_set $auth_email $upstream_http_x_auth_request_email;
    auth_request_set $auth_token $upstream_http_x_auth_request_access_token;
    proxy_set_header Host $host;
    proxy_set_header X-Auth-Request-User $auth_user;
    proxy_set_header X-Auth-Request-Email $auth_email;
    proxy_set_header X-Auth-Request-Access-Token $auth_token;
    proxy_pass http://127.0.0.1:3001;
}
location / {
    proxy_set_header Host $host;
    # A client must not say who it is
    proxy_set_header X-Auth-Request-User "";
    proxy_set_header X-Auth-Request-Email "";
    proxy_set_header X-Auth-Request-Access-Token "";
    proxy_pass http://127.0.0.1:3001;
}
```

Add your other `proxy_set_header` lines to all three locations that pass to the server: nginx does not use the lines of the `server` block in a location that has its own.

---

## Multi-server deployment

Run the server and dependencies on one machine (the **server machine**) and testrunners on separate **testrunner machines**. This keeps test execution isolated so that CPU/memory pressure from the server does not affect performance metrics.

Run one testrunner per machine for stable results.

### Server machine

1. **Clone and checkout a release tag** as in single-server step 1.

2. **Install and start the server and dependencies:**
    ```bash
    ./deploy/update.sh --mode server --domain yourdomain.com
    ```
    On the first run the script creates `.env`, generates the passwords and `QUEUE_SECRET`, and sets the URLs from your domain, like the single-server setup. After that, run `./deploy/update.sh --mode server` to update.

This exposes:

| Port | Service    |
|------|------------|
| 3000 | Server (change it with `SERVER_PUBLISH`) |
| 6379 | Redis (change it with `REDIS_PUBLISH`) |
| 9000 | SeaweedFS  |

SeaweedFS also listens on 9333 (master), 8080 (volume) and 8888 (filer) inside the Docker network. Those ports have no authentication, so never publish them. Only port 9000 (the S3 API) should ever leave the `skynet` network.

You will want to put a reverse proxy (Caddy, nginx, etc.) in front of port 3000 and 9000 for HTTPS — see [Reverse proxy examples](#reverse-proxy-examples) below.

If your testrunners upload the results with scp (see the testrunner steps below), the server machine does not need SeaweedFS. Set `SITESPEED_IO_S3_ENDPOINT=` (empty) in the `.env` of the server machine too, and `update.sh` does not start SeaweedFS, or stops it if it runs. Then only Redis (6379) must be open to the testrunners, and the reverse proxy only needs port 3000. Serve the result files from your own web server with the same `Content-Security-Policy: sandbox` header as in the examples.

If the reverse proxy runs on the server machine, or port 3000 is already in use, set `SERVER_PUBLISH` in `.env` to the address and port that the server publishes. For example, `SERVER_PUBLISH=127.0.0.1:3001` uses port 3001 and accepts connections only from the machine itself, so the web GUI is reachable only through the reverse proxy.

3. **Lock down the ports.** Redis and SeaweedFS must only be reachable from your testrunner machine(s), not from the public internet. PostgreSQL is not published, because only the server uses it. Anyone who can use Redis can add a test straight to a queue, and the testrunner runs it without the checks of the server, scripts too.

    If all testrunners run on the server machine, set `REDIS_PUBLISH=127.0.0.1:6379` in `.env`. The testrunners reach Redis in the Docker network (`REDIS_HOST=redis`), so Redis does not have to be reachable from other machines, and a firewall that stops working after a reboot cannot open it.

    The easiest and safest way is the firewall of your hosting provider (for example Hetzner Cloud Firewall, AWS security groups or DigitalOcean Cloud Firewalls): allow 6379 and 9000 only from the IP of each testrunner. If both machines are on a private network, use the private IPs, so that Redis traffic does not go over the internet.

    If you use iptables on the server, do **not** add the rules to the `INPUT` chain. Docker sends traffic to published ports past `INPUT`, so those rules do not block anything. Add them to the `DOCKER-USER` chain, which Docker checks first. Replace `<public-interface>` with the network interface that faces the internet (`ip route get 1.1.1.1` shows it, for example `eth0`) and `<testrunner-ip>` with the IP of the testrunner:

    ```bash
    # Block everyone from Redis and SeaweedFS ...
    sudo iptables -I DOCKER-USER -i <public-interface> -p tcp -m conntrack --ctorigdstport 6379 --ctdir ORIGINAL -j DROP
    sudo iptables -I DOCKER-USER -i <public-interface> -p tcp -m conntrack --ctorigdstport 9000 --ctdir ORIGINAL -j DROP
    # ... except the testrunner. -I adds a rule first in the chain, so add these after the DROP rules.
    sudo iptables -I DOCKER-USER -i <public-interface> -p tcp -m conntrack --ctorigdstport 6379 --ctdir ORIGINAL --ctorigsrc <testrunner-ip> -j ACCEPT
    sudo iptables -I DOCKER-USER -i <public-interface> -p tcp -m conntrack --ctorigdstport 9000 --ctdir ORIGINAL --ctorigsrc <testrunner-ip> -j ACCEPT
    ```

    For more testrunners, add the two `ACCEPT` lines for each IP. `-i <public-interface>` makes sure that the rules do not stop the containers from talking to each other, and a reverse proxy on the same machine can still use `127.0.0.1:9000`. Check from a machine that is not a testrunner that the ports are closed, for example with `nc -zv <server-ip> 6379`.

    The rules are gone after a reboot. To add them again, put the commands in a script and run it from a systemd service that starts after Docker (`After=docker.service`).

4. **`QUEUE_SECRET` signs the tests.** A test in Redis holds the sitespeed.io configuration, the script and the Docker image to run, and the testrunner runs what it finds there. With the same `QUEUE_SECRET` in the `.env` of the server and every testrunner, the server signs each test and the testrunners run only signed tests, so someone who gets into Redis cannot make them run anything. A first install makes the secret for you. On an older install without it, make one with `openssl rand -hex 24` and set it on the server first and then on the testrunners: a testrunner with the secret does not run tests from a server without it.

### Testrunner machine

1. **Clone the repository and checkout the same release tag:**
    ```bash
    git clone https://github.com/sitespeedio/onlinetest.git
    cd onlinetest
    git checkout <release-tag>
    ```

2. **Create `.env`** with the lines that the server machine prints:
    ```bash
    # On the server machine
    ./deploy/update.sh --mode server --testrunner-env
    ```
    Put the printed lines in `.env` on the testrunner machine, replace `SERVER_ADDRESS` with the address of the server machine, and choose a `LOCATION_NAME`. Those lines are all that a testrunner needs: the versions, the sitespeed.io image and the other settings come from the release. `update.sh` sets `LOCATION_HOSTNAME`, the name of the machine in the admin page and the metrics, if you leave it empty. You can add any setting from `.env.example`, for example `LOCATION_API_ONLY`.

    To store the results somewhere else than SeaweedFS, for example on your own web server with scp, set `SITESPEED_IO_S3_ENDPOINT=` (empty) and put the upload settings in a sitespeed.io configuration file on the testrunner machine:
    ```
    SITESPEED_IO_S3_ENDPOINT=
    RESULT_BASE_URL=https://results.yourdomain.com
    DOCKER_EXTRAPARAMETERS=--cap-add=NET_ADMIN --shm-size=4g -v /config:/config
    SITESPEEDIO_CONFIG_FILE=/config/gui.json
    SITESPEEDIO_API_CONFIG_FILE=/config/api.json
    ```
    Every test extends `SITESPEEDIO_CONFIG_FILE`. Tests from the API extend `SITESPEEDIO_API_CONFIG_FILE` instead, so you can keep settings such as Graphite for your own tests. The paths are inside the sitespeed.io container, so `DOCKER_EXTRAPARAMETERS` mounts the directory.

3. **Start the testrunner:**
    ```bash
    ./deploy/update.sh --mode testrunner
    ```

4. **Enable network throttling (Linux only).** `update.sh` warns when the `ifb` kernel module is not loaded. Load it now and at every boot:
    ```bash
    sudo modprobe ifb numifbs=1
    echo ifb | sudo tee /etc/modules-load.d/ifb.conf
    ```

### Adding a third (or Nth) testrunner

Each testrunner machine follows the same recipe as the first — clone the repo, write the same `.env` (point at the same `REDIS_HOST`, share the same `REDIS_PASSWORD`/`QUEUE_SECRET`/`MINIO_*` secrets), then `docker compose -f deploy/docker-compose.production-testrunner.yml up -d`. `LOCATION_NAME` decides what the new machine does:

- **A new `LOCATION_NAME`** adds a new location that users can choose.
- **The same `LOCATION_NAME` as an existing testrunner** adds capacity to that location. The machines share the queue and each test runs on one of them. Give them the same setup, so a test gives the same result on each of them.

On Android farms, each phone is connected to one machine, so the `deviceId` in `testrunner/config/testrunner.yaml` must be unique.

Don't forget the firewall step: the server machine needs to accept Redis (6379) and SeaweedFS (9000) traffic from each new testrunner IP. Add the new IP to your provider firewall, or repeat the `ACCEPT` rules from the lock-down step for every additional runner.

A few minutes after a runner boots it should appear under **Connected testrunners** on `/admin` with a green "fresh" badge. If it doesn't show up:

- **Nothing in the table** — the testrunner couldn't reach Redis. Check `REDIS_HOST`/`REDIS_PASSWORD` and the firewall.
- **Row shows up but stays "stale"** — the runner registered once but stopped heartbeating. Check the testrunner logs for Redis errors.
- **Server logs `Testrunner queue collision: <hostA> and <hostB> both claim queue <name>`** — two runners claim the same Android `deviceId` on the same location. Give each phone its own `deviceId` and restart.
- **Server logs `Testrunners <hostA> and <hostB> share queue <name> but have a different setup`** — two runners use the same `LOCATION_NAME` but offer different test types or browsers, or only one of them has `LOCATION_API_ONLY=true`. Give them the same setup, or give one of them another `LOCATION_NAME`.

### A testrunner only for API tests

To keep a testrunner for your own tests, for example monitoring tests that send metrics to Graphite, set `LOCATION_API_ONLY=true` in its `.env`. The web GUI does not show that location and does not accept tests for it. Tests from the API use it with `--api.location <its LOCATION_NAME>`. Users of the web GUI use your other testrunners, so their tests do not wait for your monitoring tests or change their measurements.

### Reverse proxy examples

If you are running the multi-server setup you need your own reverse proxy in front of the server machine. Here are examples for Caddy and nginx.

Both examples send a `Content-Security-Policy: sandbox` header with the results. Tests write the result files, and a scripting test can put its own HTML and JavaScript there. The sandbox gives each result page its own origin, so its scripts cannot act on the onlinetest site. The sitespeed.io report, including the waterfall, video and filmstrip, works with the sandbox. Keep the header if you write your own proxy configuration.

#### Caddy

```
yourdomain.com {
    handle /sitespeedio/* {
        header {
            Content-Security-Policy "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads"
            defer
        }
        reverse_proxy <server-machine-ip>:9000
    }
    handle {
        reverse_proxy <server-machine-ip>:3000
    }
}
```

#### nginx

```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;

    ssl_certificate     /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    location /sitespeedio/ {
        proxy_hide_header Content-Security-Policy;
        add_header Content-Security-Policy "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox allow-downloads" always;
        proxy_pass http://<server-machine-ip>:9000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        proxy_pass http://<server-machine-ip>:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$host$request_uri;
}
```

---

## Configuration reference

### Server and testrunner configuration files

The server and testrunner each have a YAML configuration file with many options:

* **Server**: [server/config/server.yaml](https://github.com/sitespeedio/onlinetest/blob/main/server/config/server.yaml)
* **Testrunner**: [testrunner/config/testrunner.yaml](https://github.com/sitespeedio/onlinetest/blob/main/testrunner/config/testrunner.yaml)

Put your own server settings in `server.local.yaml` in the root of the project, in the same format as the server configuration file. `./deploy/update.sh` makes it on the first run, updates never change it, and all Docker setups mount it into the server. Keep passwords, keys and what differs per machine in `.env`; a setting in `.env` wins over `server.local.yaml`.

You can also mount your own copy of a configuration file into the containers using Docker volumes.

### Domain validation

Use `VALID_TEST_DOMAINS` to restrict which URLs can be tested. This is a regular expression matched against the host name of each submitted URL (for example `www.example.com`, without `https://`). Only tests added in the web GUI are checked: anyone with the API key can test any domain, so keep the key secret. Examples:

```
# Allow only example.com and mysite.org (with subdomains)
VALID_TEST_DOMAINS=^(.*\.)?(example\.com|mysite\.org)$

# Allow only specific subdomains
VALID_TEST_DOMAINS=^(www\.|staging\.)example\.com$

# Allow all domains (only for private/internal instances)
VALID_TEST_DOMAINS=.*
```

### Data retention

Every test stores its HAR and browsertime result in PostgreSQL. Once a day the server removes test data that is older than `retention.days` (30 by default, the same as the result files in SeaweedFS). With `retention.remove: test` (the default) the server removes the whole test, so it is gone like its result files. With `retention.remove: data` it clears the HAR and the browsertime result and keeps the test in search, but the link to the result stops working. Tests that wait or run are never removed. In `.env`:

```
# Keep 90 days and keep the tests in search
RETENTION_DAYS=90
RETENTION_REMOVE=data

# Keep everything
RETENTION_DAYS=0
```

If you start the server with your own configuration file and it has no `retention` section, nothing is removed.

### Versions

Each onlinetest release sets the versions that it was tested with: Redis, PostgreSQL, SeaweedFS, the server, the testrunner and the sitespeed.io image that runs the tests. An update of onlinetest gives you all of them. Set a version in `.env` only to pin it (see `.env.example`). Before 7.12.0, `.env` had all versions, so an older install keeps the versions it was installed with: `update.sh` warns for each one that is not the version of the release, and you remove the line to follow the release. Keep `POSTGRESQL_DOCKER_VERSION` when the warning says that the major version differs: a new major version of PostgreSQL cannot read the old data without a dump and a restore.

### sitespeed.io version

The release sets the sitespeed.io Docker image that the testrunner uses, and `update.sh` pulls its newest release of that major version. Pin an exact version in `.env` so that a new sitespeed.io release does not change your metrics:

```
SITESPEED_IO_CONTAINER=sitespeedio/sitespeed.io:44.0.0
```

### Connectivity throttling (Linux only)

To use network throttling profiles (3G, Cable, etc.) inside Docker containers on Linux, load the `ifb` kernel module:

```bash
sudo modprobe ifb numifbs=1
```

Add this to `/etc/modules` or a systemd unit to persist across reboots. On macOS, only native connectivity is available when running inside Docker.

---

## Start on boot

All containers use `restart: always`, so Docker will restart them after a crash. But after a full server reboot, the Docker daemon itself must be running. Enable it to start on boot:

```bash
sudo systemctl enable docker
```

If you use connectivity throttling, the `ifb` kernel module also needs to load on boot. Add it to `/etc/modules`:

```bash
echo "ifb" | sudo tee -a /etc/modules
```

Or create a systemd unit that runs `modprobe ifb numifbs=1` before Docker starts.

---

## Log rotation

Docker containers can produce large log files over time. Configure log rotation in `/etc/docker/daemon.json`:

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

This limits each container's log to 3 files of 10 MB each. Restart Docker after changing this:

```bash
sudo systemctl restart docker
```

You can also set log options per-service in the compose file if you want different limits for specific containers:

```yaml
services:
  sitespeed.io-server:
    logging:
      driver: json-file
      options:
        max-size: "50m"
        max-file: "5"
```

---

## Updating

Run the helper script with the mode that matches the host:

```bash
./deploy/update.sh --mode all-in-one   # single-server (Caddy host)
./deploy/update.sh --mode server       # multi-server, server box
./deploy/update.sh --mode testrunner   # multi-server, testrunner box
```

It pulls the latest images, runs `docker compose up -d --remove-orphans`, prints container status, and tails logs for 10 seconds.

To move to a new major release of the server/testrunner, pass `--version`:

```bash
./deploy/update.sh --mode server --version 8
./deploy/update.sh --mode testrunner --version 8
```

This rewrites `SITESPEED_IO_SERVER_VERSION` and `SITESPEED_IO_TESTRUNNER_VERSION` in `.env` to `8` before pulling. With only the major version, later 8.x releases come with each update. Read [Upgrading to a new major version](#upgrading-to-a-new-major-version) before you change the major version.

### Back up PostgreSQL

PostgreSQL holds the test history: every test, its configuration and script, and its HAR and browsertime result. The result pages are in SeaweedFS and expire after 30 days, so they are not part of this backup.

Run this from the repository root on the machine that runs PostgreSQL. On a multi-server setup, use `deploy/docker-compose.production-server.yml` instead.

```bash
docker compose --env-file .env -f deploy/docker-compose.production.yml exec -T postgresql \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
  > onlinetest-$(date +%F).dump
```

To restore a backup (this replaces the data that is in the database now):

```bash
docker compose --env-file .env -f deploy/docker-compose.production.yml exec -T postgresql \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' \
  < onlinetest-2026-10-20.dump
```

### Upgrading to a new major version

A major version changes how onlinetest works, and you can need to change `.env` before you update. Do these steps:

1. [Back up PostgreSQL](#back-up-postgresql).
2. Read the bold notes in the [changelog](../CHANGELOG.md) for each major version between your version and the new one. If you skip a version, for example from 4 to 6, do the steps for each version.
3. Change `.env` as the notes tell you.
4. Update with `update.sh` and `--version`. On a multi-server setup, update the server first and then each testrunner. Run the same major version on the server and all testrunners.
5. Look for warnings in the server log, run a test, open its result and make sure that `/admin` asks for a password:
    ```bash
    docker compose --env-file .env -f deploy/docker-compose.production.yml logs sitespeed.io-server | grep -i warn
    ```

#### Upgrading to 8.0

* **Run migration 003 before you update the server.** The new server does not start until it is applied. Run it from the repository root while the old server still runs, with `COMPOSE_FILE` set to the compose file that you use:
    ```bash
    export COMPOSE_FILE=deploy/docker-compose.production.yml   # or docker-compose.production-server.yml
    ./server/database/migrations/003-test-owner.sh backup
    ./server/database/migrations/003-test-owner.sh dry-run
    ./server/database/migrations/003-test-owner.sh apply
    ./server/database/migrations/003-test-owner.sh verify
    ```
    The migration adds a column and an index. It does not change the tests that you have.
* **Update with `--version 8`** (`./deploy/update.sh --mode <mode> --version 8`), the server first and then each testrunner. An install that once ran `--version 7` has `7` in `.env`, and stays on 7 without it.
* **Nothing else changes until you turn it on.** The login (`COMPOSE_PROFILES=login`) and the search for own tests (`SEARCH_ONLYOWNTESTS`) are off by default, see [Ask users to sign in](#ask-users-to-sign-in).

#### Upgrading to 7.0

* **Run migration 002 before you update the server.** The new server does not start until it is applied. Run it from the repository root while the old server still runs, with `COMPOSE_FILE` set to the compose file that you use:
    ```bash
    export COMPOSE_FILE=deploy/docker-compose.production.yml   # or docker-compose.production-server.yml
    ./server/database/migrations/002-api-tests-and-dates.sh backup
    ./server/database/migrations/002-api-tests-and-dates.sh dry-run
    ./server/database/migrations/002-api-tests-and-dates.sh apply
    ./server/database/migrations/002-api-tests-and-dates.sh verify
    ```
    Existing dates are read as UTC. If your server ran in another time zone, old tests move by that offset, one time.
* **Command line options in the web GUI are off.** To turn them on again, set `ALLOWCOMMANDLINE=true` in `.env`.
* **Tests stop after 60 minutes, and tests from the web GUI can have at most 21 iterations.** Change this with `TEST_TIMEOUT` and `MAXITERATIONS` in `.env`.
* **Multi-server setup:** PostgreSQL is no longer published. If you set `POSTGRESQL_HOST` to the server machine's IP on the server box, set it back to `postgresql`. Check that the firewall really blocks Redis and SeaweedFS, see step 3 in [Server machine](#server-machine).
* **If you changed `redis-conf/redis.conf`,** restore it before you update. Redis gets its password from `.env`.

#### Upgrading to 6.0

* **Tests older than 30 days are removed from PostgreSQL.** The first pass runs a minute after the server starts. To keep your test history, set `RETENTION_DAYS=0` in `.env` before you update, or set `RETENTION_REMOVE=data` to keep the tests in search and only clear their HAR and browsertime result. See [Data retention](#data-retention).
* **Scripting tests are off in the web GUI.** API calls with the API key can still add them. To allow them in the web GUI again, set `DISABLESCRIPTING=false` in `.env`. Do this only if you trust everyone who can open the web GUI, because a scripting test runs Node.js code on the testrunner.

#### Upgrading to 5.0

Result storage changes from MinIO to SeaweedFS and the API needs a key. See [Upgrading from MinIO to SeaweedFS](#upgrading-from-minio-to-seaweedfs) and set `API_KEY` in `.env`.

### Upgrading from MinIO to SeaweedFS

Result storage moved from MinIO (whose community edition was archived
in 2026) to SeaweedFS. The S3 port (9000) and the
`MINIO_USER`/`MINIO_PASSWORD` variables are unchanged, so the upgrade
is two `.env` edits on the machine that runs storage:

1. Pull the new compose files (`git pull` or checkout the new tag).
2. In `.env`: add `SEAWEEDFS_DOCKER_VERSION=4.46` and change
   `SITESPEED_IO_S3_ENDPOINT` from `http://minio:9000` to
   `http://seaweedfs:9000`. The `MINIO_DOCKER_VERSION` and
   `MINIO_MC_DOCKER_VERSION` lines are no longer used and can be
   removed.
3. Run `./deploy/update.sh` with your usual mode. `--remove-orphans`
   removes the old `minio` and `mc` containers; `seaweedfs-init`
   creates the bucket and the 30 day expiry automatically.
4. Single-server only: `docker compose -f deploy/docker-compose.production.yml restart caddy`.
   The Caddyfile now proxies results to `seaweedfs` and Caddy doesn't
   re-read a changed config file on its own.

Multi-server testrunner boxes need no changes at all: their
`SITESPEED_IO_S3_ENDPOINT` points at the server machine's IP and port
9000, both of which still work, and the firewall rules stay the same.

Old results are **not** migrated automatically: links to runs uploaded
before the switch stop working unless you copy them over (see below).
They would have expired within 30 days anyway. The test history in
PostgreSQL is untouched. If you run your own reverse proxy in front of
result storage (instead of the bundled Caddyfile), repoint it from the
MinIO container to `seaweedfs:9000`.

#### Keeping the old results

MinIO stores objects in its own on-disk format, so the files cannot be
copied straight out of the old volume. Instead, start the old MinIO
once more next to SeaweedFS and let [rclone](https://rclone.org) copy the
bucket through the S3 API. The old `minio-data` volume survives the
switch; only `docker compose down -v` removes volumes.

MinIO's images are no longer on Docker Hub or quay.io, so use the MinIO
image that is still on the machine from before the upgrade. Run
`docker images | grep minio` to find it. If it was removed (for example by
`docker system prune`), the old results cannot be read anymore. The
Chainguard image `cgr.dev/chainguard/minio:latest` is still public and
may read the old data, but it is a newer MinIO version and not tested
with old volumes.

Run this on the machine that runs storage, after step 3 above, while
SeaweedFS is up. Copy `MINIO_USER` and `MINIO_PASSWORD` from your `.env`:

```bash
export MINIO_USER=sitespeedio
export MINIO_PASSWORD='<the MINIO_PASSWORD value from .env>'

# Find the old volume (onlinetest_minio-data or deploy_minio-data)
# and the old MinIO image
docker volume ls | grep minio-data
docker images | grep minio

# Start the old MinIO on the skynet network without publishing any port
docker run -d --rm --name minio-old --network skynet \
  -v <project>_minio-data:/data \
  -e MINIO_ROOT_USER="$MINIO_USER" -e MINIO_ROOT_PASSWORD="$MINIO_PASSWORD" \
  <the minio image from the list> server /data

# Copy the bucket. Safe to re-run: it only copies what is missing.
docker run --rm --network skynet \
  -e RCLONE_CONFIG_OLD_TYPE=s3 -e RCLONE_CONFIG_OLD_PROVIDER=Minio \
  -e RCLONE_CONFIG_OLD_ENDPOINT=http://minio-old:9000 \
  -e RCLONE_CONFIG_OLD_ACCESS_KEY_ID="$MINIO_USER" \
  -e RCLONE_CONFIG_OLD_SECRET_ACCESS_KEY="$MINIO_PASSWORD" \
  -e RCLONE_CONFIG_NEW_TYPE=s3 -e RCLONE_CONFIG_NEW_PROVIDER=SeaweedFS \
  -e RCLONE_CONFIG_NEW_ENDPOINT=http://seaweedfs:9000 \
  -e RCLONE_CONFIG_NEW_ACCESS_KEY_ID="$MINIO_USER" \
  -e RCLONE_CONFIG_NEW_SECRET_ACCESS_KEY="$MINIO_PASSWORD" \
  rclone/rclone:1.71.2 copy old:sitespeedio new:sitespeedio --progress

# Stop the old MinIO (--rm removes the container) and reclaim the disk
docker stop minio-old
docker volume rm <project>_minio-data
```

The copy keeps content types, so the old reports render as before. Every
copied object gets a fresh 30 day TTL from the time of the copy, so old
results live up to 30 more days. Large volumes take a while; run the
copy in `tmux` or `screen` so a dropped SSH session doesn't interrupt it.
