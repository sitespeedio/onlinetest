# Onlinetest changelog

This changelog combines the server and testrunner changes. The changelog do [semantic versioning](https://semver.org).

## 8.6.2 - 2027-01-02

### Fixed
* When GitHub refuses the token of a signed-in user, for example after many sign-ins with the same app, the user goes to the sign-in page with a short text instead of an error page. One click gives a new token and the test starts, without a sign-out first. Update the server [#433](https://github.com/sitespeedio/onlinetest/pull/433).

## 8.6.1 - 2027-01-02

### Fixed
* The checkbox *The site is under EU law* is under the *Cookie banner* choice, in the same box, without the long hint. On a row of its own it took attention from the main settings and looked unrelated to the consent. Update the server [#432](https://github.com/sitespeedio/onlinetest/pull/432).

## 8.6.0 - 2027-01-01

### Added
* The start page has a checkbox *The site is under EU law*. The coach then warns when a US company handles the traffic to the site, and when the test leaves the cookie banner, it checks the trackers that run before the user makes a choice. Update the server. The testrunner needs sitespeed.io 44.12.0 or later [#430](https://github.com/sitespeedio/onlinetest/pull/430).
* Hide the *Cookie banner* choice with `html.useConsent: false` (`HTML_USECONSENT=false` in `.env`). Then all tests from the web GUI test the first visit, and the server ignores a consent that is sent anyway. Update the server [#430](https://github.com/sitespeedio/onlinetest/pull/430).
* The Docker images of the server and the testrunner have a SLSA provenance and an SBOM, which Docker Hub shows as the security metadata, and they are signed with cosign. The npm packages are published from GitHub Actions with a provenance attestation. The repository also has a `publiccode.yml` that describes onlinetest for public organisations [#431](https://github.com/sitespeedio/onlinetest/pull/431).

### Fixed
* `update.sh` restarts the server when `server.local.yaml` has changed. Before, the server kept the old settings until the image or `.env` changed, because it reads the file only when it starts. Run `update.sh` again after you change the file [#427](https://github.com/sitespeedio/onlinetest/pull/427).
* The Scripting tab explains what a script can do, and why it is turned off, when the server does not allow scripting tests. Update the server [#428](https://github.com/sitespeedio/onlinetest/pull/428).

## 8.5.1 - 2026-12-29

### Fixed
* The supporter of a location shows only on the page of a running test, not on the start page. On the start page the text stood between the intro and the test form, where the user wants to start a test. On the page of a running test the user waits anyway. To name a sponsor on the start page, use `html.intro`. Update the server [#426](https://github.com/sitespeedio/onlinetest/pull/426).

## 8.5.0 - 2026-12-29

### Added
* The text of a supporter in `locations` can be a list of texts. Before, a user who ran many tests saw the same text each time. Now each test shows one of the texts, and the page of the test keeps the same text while the test runs. The start page shows a random text from the list. A single text works as before. In `.env`, a list is a JSON array, for example `LOCATIONS_FRANKFURT_SUPPORTER_TEXT='["First text","Second text"]'`. Update the server [#424](https://github.com/sitespeedio/onlinetest/pull/424).

## 8.4.0 - 2026-12-28

### Added
* The *Tests* tab of the admin page shows the user who added each test from the web GUI, under the URL. Before, you could see that a test came from the web GUI but not from whom, so you had to look in the database to find the user behind a test that you want to stop. Tests from the API, and tests from before the login, have no user. Only admin shows the user: the search page does not. Update the server [#420](https://github.com/sitespeedio/onlinetest/pull/420).
* The *Tests* tab of the admin page has an *Auto-refresh* switch, like the search page. It updates the list every 15 seconds and pauses when the tab is hidden, so you can watch the queue without reloading the page. It is off by default, and the browser remembers your choice. Update the server [#417](https://github.com/sitespeedio/onlinetest/pull/417).

### Fixed
* The *Tests* tab of the admin page shows the time in the time zone of the browser, as the search page does. Before, it showed UTC, so the same test had two different times on the two pages. Hold the mouse over a time to see it in UTC. Update the server [#416](https://github.com/sitespeedio/onlinetest/pull/416) and [#417](https://github.com/sitespeedio/onlinetest/pull/417).
* The buttons of a test that waits or runs on the *Tests* tab of the admin page no longer cover the time the test was added. The three buttons did not fit, and now go on two lines. Update the server [#422](https://github.com/sitespeedio/onlinetest/pull/422).

## 8.3.1 - 2026-12-27

### Fixed
* With `MINGITHUBACCOUNTAGEDAYS`, a user whose GitHub token no longer works now gets "Your GitHub sign-in does not work anymore. Sign out and sign in again." and a link to sign out. Before, the test was refused with "Try again later", but to try again never helped. GitHub revokes a token, for example the oldest one after 10 sign-ins with the same app, while the sign-in cookie still has it, and only a new sign-in gives a new token. Update the server [#415](https://github.com/sitespeedio/onlinetest/pull/415).

## 8.3.0 - 2026-12-27

### Added
* Show your own text while a test waits in the queue, with `html.queueText` in `server.local.yaml` (`HTML_QUEUETEXT` in `.env`), for example how users can help you run more testrunners. When the queue is long, users look at the waiting page for a while, and that is a good place to ask for support. The text shows only while the test waits. HTML is allowed, and its links open in a new window, so the user keeps the page of the test. Without the setting nothing changes. Update the server [#414](https://github.com/sitespeedio/onlinetest/pull/414).

## 8.2.0 - 2026-12-26

### Added
* While a test waits, the running page tells how many tests are before it in the queue, or that it runs next. Before, the page showed the place only from the second place on, so a test that would run next showed only the time in the queue, and users could not tell if they waited for one test or for many. The tab title says *Next* when the test runs next. Update the server [#413](https://github.com/sitespeedio/onlinetest/pull/413).

## 8.1.0 - 2026-12-26

### Added
* With the login on, a user who clicks *Analyze* without a login now gets a sign-in page in the design of onlinetest, and the test starts after the sign-in. Before, the user got the plain sign-in page of oauth2-proxy and came back to an empty start page, so the test had to be added again. The start page keeps the form in the browser tab during the sign-in and sends it when the user comes back. The sign-in page tells why the server asks for a sign-in, how old a GitHub account must be (`MINGITHUBACCOUNTAGEDAYS`) and that the user name is saved with the tests. Update the server and run `update.sh` from the new release, which has the new Caddy configuration. With your own reverse proxy (`--mode server`), change the redirect of a POST without a login from `/oauth2/sign_in?rd=/` to `/signin/`, see the nginx example in the [production guide](deploy/PRODUCTION.md#login-with-your-own-reverse-proxy---mode-server). The old redirect still works, but then the test must be added again [#410](https://github.com/sitespeedio/onlinetest/pull/410).
* Accept or reject the cookie banner before a test, with the new *Cookie banner* choice on the start page. Most sites in Europe show a cookie banner on the first visit, so a test measured the banner, and a page with fewer third parties than most returning visitors get. *Leave it* tests the first visit, as before. *Accept it* and *Reject it* let Browsertime give the consent before the test, so you test the page that a returning visitor sees. The testrunner needs sitespeed.io 44.5.0 or later, which `update.sh` gets: an older version runs the test without the consent. Update the server [#411](https://github.com/sitespeedio/onlinetest/pull/411).
* The admin pages link back to the start page, so an admin does not have to edit the address to add a test. Update the server [#412](https://github.com/sitespeedio/onlinetest/pull/412).

## 8.0.0 - 2026-12-26

Before you update, [back up PostgreSQL](deploy/PRODUCTION.md#back-up-postgresql) and follow [Upgrading to a new major version](deploy/PRODUCTION.md#upgrading-to-a-new-major-version).

**Major version because the database schema changes.** Run `server/database/migrations/003-test-owner.sh apply` against your PostgreSQL *before* you update the server. The new server does not start until the migration is applied, and the log tells you what to run. The previous server works on the migrated schema, so migrate first and update after. The migration adds a column for the user who added each test, and an index on it. It does not rewrite the table. New installs get the new schema automatically [#409](https://github.com/sitespeedio/onlinetest/pull/409).

### Added
* Ask users to sign in with GitHub, or with any OpenID Connect provider (Google, Microsoft, Okta, Keycloak and others), before they add, re-run or change a test. On a public server, limits per IP address do not stop someone who changes address, and with a login, abuse costs an account. oauth2-proxy does the login, and it is off until you set `COMPOSE_PROFILES=login` and the keys of your OAuth app in `.env`. The start page, the results, search and the API stay open: a user who did not sign in can fill in the form, and *Analyse* shows the sign-in page first. Signed-in users see their user name and can sign out. `MAXTESTSPERUSERPERHOUR` limits how many tests one user can add in an hour. `MINGITHUBACCOUNTAGEDAYS` refuses tests from GitHub accounts younger than that number of days, so a user that you block cannot just make a new account; when GitHub does not answer, the test is refused. The single-server setup does it all with its Caddy. With `--mode server`, oauth2-proxy runs on `127.0.0.1:4180` and your own reverse proxy must ask it: the production guide has an example for nginx. Your proxy must remove the `X-Auth-Request-*` headers when a client sends them, or anyone can say that they are another user. Update the server and run `update.sh` from the new release, which has the new compose files and Caddy configuration [#408](https://github.com/sitespeedio/onlinetest/pull/408).
* With the login on, `SEARCH_ONLYOWNTESTS=true` makes search show signed-in users only the tests that they added, and the tests from the API, for example your monitoring tests. Before, everyone could see which sites other users test. Users who did not sign in see only the tests from the API, admin still shows all tests, and a result page stays open for everyone who has its link. Tests from the web GUI that were added before the migration have no user, so only admin shows them. Needs migration 003. Update the server [#409](https://github.com/sitespeedio/onlinetest/pull/409).

## 7.18.0 - 2026-12-22

### Added
* The admin page has tabs, and a new *Tests* tab where you can find a test and cancel, delete or run it again. Before, an admin could not act on one test: a test that should not have run stayed in the search, and a test stuck in the queue could only go when you emptied the whole queue. The tab has the same search as the search page, so a public server can turn off the search page with `DISABLESEARCHGUI` and keep the search for its admins. A deleted test keeps its result pages until the retention removes them. Update the server [#403](https://github.com/sitespeedio/onlinetest/pull/403).
* Cancel a running test on the *Tests* tab. Its testrunner stops the container at once, and the test does not run again. Before, a test against the wrong site or a test that hung kept the testrunner busy until the timeout. The overview also shows the version and the sitespeed.io image of each testrunner, marks a version that is not the version of the server, shows when its location last completed a test, and warns when tests failed because they had no valid signature, which means that the server and the testrunner do not have the same `QUEUE_SECRET`. Update the server, and the testrunners to cancel running tests: an older testrunner runs the test to the end [#404](https://github.com/sitespeedio/onlinetest/pull/404).
* A *Usage* tab in admin with the most tested URLs and scripts per location for the last 24 hours and the last 7 days, with how many failed. Each one links to its tests on the *Tests* tab. Before, you had to query the database to see who used a public server and for what. Update the server [#406](https://github.com/sitespeedio/onlinetest/pull/406).
* A *Settings* tab in admin that shows the settings the server runs with, where each value comes from (the default, `server.local.yaml` or `.env`) and when `.env` overrides `server.local.yaml`. Before, you had to read three files and know which one wins. It never shows secrets: only if a password, key or secret is set. It also warns when a location is set both in `.env` and in `server.local.yaml`, because the server then uses only one of them. Update the server [#407](https://github.com/sitespeedio/onlinetest/pull/407).

### Fixed
* A page on another site could make the browser of a logged-in admin empty a queue, because the browser sends the admin login with each request to the server. The admin page now refuses changes that come from another site. Update the server [#402](https://github.com/sitespeedio/onlinetest/pull/402).
* A test that failed within milliseconds, for example a test without a valid signature, could show as active in the search and on the admin page for five minutes. The server got the status changes in the right order, but wrote them on different database connections, so a later one could finish first. The status changes of a test are now written one after the other. Update the server [#405](https://github.com/sitespeedio/onlinetest/pull/405).
* Empty queue on the admin page gave an error page when the server had restarted after you opened the page [#403](https://github.com/sitespeedio/onlinetest/pull/403).

## 7.17.2 - 2026-12-22

### Fixed
* A test that went back to the queue because its testrunner stopped during the test, for example when an update replaced a testrunner older than 7.15.0, showed the iterations of the stopped run on the running page as if they were progress, and mixed them with the new run. Its time in the queue counted from the start of the stopped run, so a test that had waited a minute showed 14 minutes. While the test waits, the page now hides the old iterations, and it says that the test runs again instead of showing a queue time. Update the server [#393](https://github.com/sitespeedio/onlinetest/pull/393).
* The HTML minifier of the server, which ran on each page, has a regular expression that can use the CPU of the server for a long time, and pages can hold text from users. The package is abandoned, so it will never be fixed. The minifier is removed: gzip already removes nearly all of what it saved. Other packages with known vulnerabilities (path-to-regexp, lodash and some more) are updated in the server and the testrunner. Update the server and the testrunners [#397](https://github.com/sitespeedio/onlinetest/pull/397).
* The Docker images and the installs in CI no longer run the install scripts of the npm packages. An install script runs code from a package on the machine when it is installed, which is how a compromised package steals secrets, and no package of onlinetest needs one. If you install with Node.js, `npm ci` in `server` and `testrunner` also skips them [#396](https://github.com/sitespeedio/onlinetest/pull/396).

## 7.17.1 - 2026-12-18

### Fixed
* A testrunner that started while Redis was down gave up after one second and stayed down, because Docker does not start a container again when it stops that soon after its start. This happened after a reboot when the testrunner started before Redis, or when it started while the server machine was down or updated: the server then removed the testrunner, and the tests waited. The testrunner now waits until Redis is there, and still stops at once if you stop it while it waits. A new test restarts each part of the stack, and the whole machine, and checks that a test runs after each restart. Update the testrunner [#390](https://github.com/sitespeedio/onlinetest/pull/390) [#392](https://github.com/sitespeedio/onlinetest/pull/392).
* `./deploy/update.sh` with the wrong `--mode`, for example `--mode testrunner` in the folder of the server, removed the containers of the other mode, like the server, Redis and PostgreSQL. It now stops before it changes anything and tells how to go on. After an update it also tells which version the server and the testrunner run, and warns when it is not the version of the checkout: the images of a new release are published some minutes after the release, and an update before that got the previous release without telling you [#391](https://github.com/sitespeedio/onlinetest/pull/391).

## 7.17.0 - 2026-12-18

### Added
* New connectivity `wifi` in the connectivity list, for tests and for replays: 240 Mbps down, 120 Mbps up and 1 ms RTT. There was no choice between `cable` (5 Mbps) and `native`, and `native` on a server in a data centre is much faster than the connection of any user. The testrunners need sitespeed.io 44.4.0 or later, which `./deploy/update.sh` gets: with an older version a test with `wifi` fails. If you pin `SITESPEED_IO_CONTAINER` to an older version, update it. If you set the connectivity list of a location yourself, add `wifi` to it to offer it. Update the server and the testrunners [#388](https://github.com/sitespeedio/onlinetest/pull/388).

### Fixed
* The menu links show on phones. On a phone, Home and Search were behind a hamburger button, so it took two taps to get to the search, and users had to guess what the button hides. Both links fit next to the logo, or on the line below it on a narrow phone [#383](https://github.com/sitespeedio/onlinetest/pull/383).

## 7.16.0 - 2026-12-16

### Added
* A server that only tests some domains can let users ask for more. Set `HTML_DOMAINREQUESTURL` in `.env` to a page where users can ask, for example a GitHub issue form, and the error page for a domain that the server cannot test links to it, with `{domain}` in the URL replaced by the domain. Before, the user only got "This server can't test example.com" and no way to ask for it [#381](https://github.com/sitespeedio/onlinetest/pull/381).
* `VALID_TEST_DOMAINS` (and `validTestDomains` for a location) also takes a list of domains, for example `example.com,mysite.org`, that allows each domain and its subdomains. One regular expression is hard to read and easy to break when the list grows, and a domain used on its own as a regular expression also matched `example.com.evil.net` and `notexample.com`. A value with only domains is read as a list; anything else is still a regular expression, so your configuration works as before [#381](https://github.com/sitespeedio/onlinetest/pull/381).
* The start page shows which sites you can test, in a fold under the intro, when the domains are a list. Before, users found out by getting an error after they had typed a URL. With several locations, it shows the sites of the chosen location, and the link to ask for another site when `HTML_DOMAINREQUESTURL` is set. A regular expression cannot be shown as a list, so with one the start page is as before [#382](https://github.com/sitespeedio/onlinetest/pull/382).

## 7.15.0 - 2026-12-14

### Added
* A running test on the search page is a yellow status with a dot that pulses, so you can see at a glance that it runs. Before, it was a plain "active" link, while completed and failed tests have colored pills. The dot does not pulse for users who ask for reduced motion [#380](https://github.com/sitespeedio/onlinetest/pull/380).

### Fixed
* An update or a restart of the testrunner killed the test that was running. Docker waits only 10 seconds after a stop and a test takes minutes, so the test ran again from the start on the next testrunner: it ran twice, and a monitoring test could send its metrics twice. The testrunner now stops taking new tests, finishes the running test and then exits, and keeps its heartbeat until then so the server does not remove it while it works. Docker waits up to 65 minutes, longer than the default test time limit; set `TESTRUNNER_STOP_GRACE_PERIOD` in `.env` if you have a longer `TEST_TIMEOUT`. A second Ctrl+C or signal still stops at once. This makes it safe to update a testrunner while it runs a test. Update the testrunner [#379](https://github.com/sitespeedio/onlinetest/pull/379).

## 7.14.0 - 2026-12-13

### Added
* The search page shows the run and added dates in the time zone of your browser. Before, the dates were in the time zone of the server, often UTC in Docker, so you had to convert every time, and a test that ran just after midnight showed the day before. The date format from the configuration is kept. Without JavaScript, or with a date format that uses more than the plain date and time tokens, you see the server time as before. The `date:`, `before:` and `after:` filters still use the day of the database [#376](https://github.com/sitespeedio/onlinetest/pull/376).

### Fixed
* The replay tag in the search results had a blue border and was the loudest thing in the row. It now has the same pill shape as the test status [#377](https://github.com/sitespeedio/onlinetest/pull/377).
* A script test sent through the sitespeed.io API ran with a double file extension, for example `loginWikipedia.js.mjs`, and that name showed up in the result. The API sends the file name of the script and the testrunner added `.mjs` or `.cjs` to it. The testrunner now removes an existing `.js`, `.mjs` or `.cjs` first, and the content of the script still decides if it runs as an ES module or CommonJS. The same happened when a name typed in the web GUI ended with `.js`. Update the testrunner [#378](https://github.com/sitespeedio/onlinetest/pull/378).

## 7.13.0 - 2026-12-11

### Added
* The page of a running test has 71 tips instead of 16, so a user who waits for a few tests does not see the same tips again and again. The new tips are about how to choose what to test, how to see when the numbers come from the test setup and not from the page, and how to make the page faster. A new group, *Get more out of sitespeed.io*, names one sitespeed.io option at a time and what you get from it. The Coach shows a new tip every 15 seconds instead of every 30, because many tests finish in a minute or two [#373](https://github.com/sitespeedio/onlinetest/pull/373) [#374](https://github.com/sitespeedio/onlinetest/pull/374).

### Fixed
* Script tests could not be added through the API. The sitespeed.io CLI sends the file name of the script where a URL test sends the URL, and the server checked that file name as a URL and answered that the URL is not valid. A script test from the API now skips the URL check and is stored without a URL, like a script test from the web GUI. Update the server [#375](https://github.com/sitespeedio/onlinetest/pull/375).

## 7.12.0 - 2026-12-11

### Added
* The page of a running test shows the URL that it tests. The log is folded away since 7.11.0, and the URL was only in the log, so the page did not show what it tested. The page also shows a tip from the Coach about how to make a page faster or how to run performance tests that you can trust, and another tip every 30 seconds. The tips are in `server/config/tips.yaml`; to add a tip, add a line [#372](https://github.com/sitespeedio/onlinetest/pull/372).
* `./deploy/update.sh --mode server --testrunner-env` prints the lines that the `.env` of a testrunner machine needs. Before, you copied six values from the `.env` of the server by hand, and a missing `QUEUE_SECRET` made the testrunner skip every test. A server machine of a multi-server setup now installs in one step like the single-server setup, with `--domain` [#369](https://github.com/sitespeedio/onlinetest/pull/369) [#370](https://github.com/sitespeedio/onlinetest/pull/370).
* `LOCATION_CONNECTIVITY` in the `.env` of a testrunner sets the connectivity profiles that users can choose, for example `native`. Docker on macOS cannot throttle, but the web GUI offered 3g, 4g and cable, so a user got native without knowing it. `./deploy/update.sh --mode local` sets it to native on a Mac. On Linux, `update.sh` warns when the `ifb` module that throttling needs is not loaded [#369](https://github.com/sitespeedio/onlinetest/pull/369) [#370](https://github.com/sitespeedio/onlinetest/pull/370).

### Fixed
* An update of onlinetest did not update the versions of what it runs. Each onlinetest release now sets the versions of Redis, PostgreSQL, SeaweedFS, the server, the testrunner and the sitespeed.io image that runs the tests. Before, they were in `.env`, and `update.sh` never changes an existing `.env`, so an install kept the versions of the day it was installed: an install from May still ran sitespeed.io 41. `.env.example` now has only the passwords and the real choices. A version in your `.env` still pins that version, and `update.sh` warns for each pinned version that is not the version of the release. Remove the lines from `.env` to follow the releases [#370](https://github.com/sitespeedio/onlinetest/pull/370).
* The server and the testrunner images could change without a test. They are now built on [sitespeedio/node](https://hub.docker.com/r/sitespeedio/node), pinned to a tag, instead of the floating `node:26-trixie-slim`, so every build could get another base image. Now a pull request updates the base image, in the same way as the browsers in sitespeed.io. It is the same Node build as in sitespeed.io and the image is about the same size [#371](https://github.com/sitespeedio/onlinetest/pull/371).
* The Android replay used a `deterministic.js` from 2017. It now uses the `deterministic.js` from the same WebPageReplay build as the sitespeed.io binaries. It makes `navigator.onLine` and `navigator.connection` the same in every run, so pages that adapt to the network behave the same, and works in workers. It needs a `wpr` from November 2026 or later on the testrunner machine, so update `wpr` at the same time [#367](https://github.com/sitespeedio/onlinetest/pull/367).
* A one-server install published the Prometheus metrics to everyone, although the documentation says to block them. The metrics show the versions and the load of the machines. Caddy now answers `/metrics` with 404; Prometheus still reads them inside the Docker network [#369](https://github.com/sitespeedio/onlinetest/pull/369).
* A first install with a domain turns off label editing (`ALLOWLABELEDIT=false`). Before, every visitor of a public server could change the labels of the tests of other people [#369](https://github.com/sitespeedio/onlinetest/pull/369).
* `update.sh` names a testrunner after the machine when `LOCATION_HOSTNAME` is not set. A testrunner in Docker used the container ID, which changes on each update [#369](https://github.com/sitespeedio/onlinetest/pull/369).
* The Replay tab said that a replay makes the metrics much more stable. How much a replay helps depends on the page, so the text now says that the runs usually differ less from each other [#368](https://github.com/sitespeedio/onlinetest/pull/368).

## 7.11.0 - 2026-12-10

### Added
* A *Replay* tab runs the test against a [WebPageReplay](https://www.sitespeed.io/documentation/sitespeed.io/webpagereplay/) recording of the page. A test against a live site also measures the network and the servers of the site, so the metrics change from run to run and a change to the page itself is hard to see. The testrunner first records the page and then runs every iteration against the recording. The replay uses the connectivity from the Settings tab (native, cable, 4g or 3g) for the latency, and on Linux the download speed, between the browser and the recording. Before, the web GUI could only turn replay on through the command line tab. The tab is shown by default; only testrunners that run tests in Docker, and Android phones, can replay, and the tab says so for other testrunners. Set `html.useWebPageReplay: false` to hide it. Texts that a language does not have yet are now shown in English instead of as the name of the key [#360](https://github.com/sitespeedio/onlinetest/pull/360) [#361](https://github.com/sitespeedio/onlinetest/pull/361).
* A replay from the API uses the connectivity of the test, in the same way as the Replay tab: a profile like `-c 3g`, or `-c custom --latency 120` (and `--downstreamKbps`) for your own values. Before, an API replay always had 100 ms latency, so you could not compare it with a replay from the web GUI or replay on a slow network. A test without a connectivity still gets 100 ms. Update the testrunners [#364](https://github.com/sitespeedio/onlinetest/pull/364).
* The search marks tests that ran against a recording with a *replay* tag that shows the connectivity, for example *replay 3g*. Click the tag, or use `replay:` in the search, to find the replays; `replay:3g` finds the replays with that connectivity [#365](https://github.com/sitespeedio/onlinetest/pull/365).

### Fixed
* The running page of a replay shows a *Recording* step before *Testing*. Before, the recording looked like a test with one iteration, and then the count jumped to the real iterations, so the test seemed to start over. The log is folded away by default, because the steps tell the progress [#365](https://github.com/sitespeedio/onlinetest/pull/365).
* The start page and search are calmer and more consistent. The device dropdown only shows for Android, the URL field shows an example URL instead of a regular expression when `html.urlPlaceholder` is not set, links in texts use the color of the theme, the Analyze button has the same place on every tab, the search filters are light chips, Previous and Next only show when there are more pages, and a search without results says what to try [#363](https://github.com/sitespeedio/onlinetest/pull/363).
* The web GUI did not fit a phone screen. The URL field grew to a box about 300 px tall, the tabs wrapped onto two rows, the search table was wider than the screen and broke URLs after every few characters, and in the memphis theme the logo was wider than the screen. On a phone, each test in the search is now a card with the URL, the date, the status and the compare box [#362](https://github.com/sitespeedio/onlinetest/pull/362).
* The running page counted the time from when you opened the page, so a test that had run for a minute could say 0:02. The time now comes from the server: the time in the queue while the test waits, then the time since it started [#365](https://github.com/sitespeedio/onlinetest/pull/365).
* Links in the start page text (`html.intro`) and in the supporter text had the default blue and purple of the browser in the console theme. They now have the color of the theme, in light and dark.

## 7.10.1 - 2026-12-10

### Fixed
* The server did not start with 7.10.0 when `server.local.yaml` had no settings, which is how `./deploy/update.sh` makes the file: js-yaml cannot read a file with only comments, so the server stopped with "expected a document, but the input is empty" and Docker restarted it again and again. A file with only comments, or an empty file, now means no settings. If you updated to 7.10.0 and the server does not start, add a line with `{}` to `server.local.yaml`, or update to 7.10.1 [#359](https://github.com/sitespeedio/onlinetest/pull/359).

## 7.10.0 - 2026-12-09

### Added
* Your own server settings can be in `server.local.yaml` in the root of the project, in the same format as `server/config/server.yaml`. Before, everything that had to change on a Docker install went into `.env`: texts with HTML needed careful quoting and passwords sat next to start page texts. The file overrides the defaults, updates do not change it, and `./deploy/update.sh` makes it on the first run (Docker makes a folder when a file to mount does not exist). `.env` still overrides it, so existing installs work as before; when you move a setting to the file, remove it from `.env`. Keep passwords, keys, what differs per machine and `VALID_TEST_DOMAINS` in `.env` [#357](https://github.com/sitespeedio/onlinetest/pull/357).
* A location can have its own settings in `locations`: the domains that the web GUI can test there, the size of its queue, and a supporter with a name, a link, a logo and a text. The start page shows the supporter when a user chooses the location, and so does the page of a running test. Use it for example when a company pays for a server, so that its location can test more sites. A location without settings uses the settings of the server [#356](https://github.com/sitespeedio/onlinetest/pull/356).
* Each testrunner sends its version, its sitespeed.io image and when the image was built, and the server publishes them with its own version (`onlinetest_info`, `testrunner_info`, `testrunner_sitespeedio_image_created_seconds`). A tag like `main` gets a new image each night under the same name, so before nothing showed whether a new image came when failures or test times changed. The dashboard draws a line on every graph when the server restarts and when a testrunner gets a new image, and shows the current versions [#354](https://github.com/sitespeedio/onlinetest/pull/354).
* The dashboard starts with a *From the outside* section: if each site answers over HTTPS, how fast, and how many days are left on its certificate. The metrics of the server cannot show problems with nginx, DNS or the certificate. It needs the Prometheus blackbox exporter, see the README [#355](https://github.com/sitespeedio/onlinetest/pull/355).

### Changed
* The dashboard shows the median and the 90th percentile of the time in the queue, the test duration, the HTTP response time and the database query time, instead of averages. `test_queue_wait_seconds` and `test_duration_seconds` are now summaries with the exact median, 90th and 99th percentile of the tests in the last hour, because a percentile from histogram buckets is only a guess with few tests. `test_queue_wait_seconds` only has the `location` label now. The HTTP and database histograms have more buckets [#353](https://github.com/sitespeedio/onlinetest/pull/353).

### Fixed
* The testrunner measured the free space of the temporary folder, which is in memory on Ubuntu 26.04 (tmpfs), so the dashboard showed 100 % free and the low-disk alert could never fire. It now measures the disk of the machine, in Docker the disk with the images and containers. Update the testrunners [#350](https://github.com/sitespeedio/onlinetest/pull/350).
* The event loop lag was measured with 10 ms precision, so it never showed less than about 10 ms. It now has 1 ms precision [#351](https://github.com/sitespeedio/onlinetest/pull/351).
* The *Failed tests* panel in the dashboard could show up to 100000 %; it now goes from 0 to 100 % [#352](https://github.com/sitespeedio/onlinetest/pull/352).
* The error page told screen readers "Test failed" also when no test ran, for example for a domain the server cannot test [#358](https://github.com/sitespeedio/onlinetest/pull/358).

## 7.9.0 - 2026-12-09

### Added
* Each testrunner sends the CPU use, disk wait, CPU steal, load, memory and free disk space of its machine with its heartbeat, and the server publishes them in `/metrics` per testrunner. The tests run on the testrunner machines, and a busy machine makes tests slower and their metrics less stable, but before you could only see the server. You need no agent and no open port on the testrunner machines. The Grafana dashboard has a section for the machines. Update the server and the testrunners; an older testrunner sends no machine numbers [#349](https://github.com/sitespeedio/onlinetest/pull/349).
* `LOCATION_HOSTNAME` in the `.env` of a testrunner sets its name in the admin page and the metrics, for example `helsinki-1`. A testrunner in Docker used the container ID, which changes on each update. Setting `location.hostname` in the testrunner configuration file did not work before, because the configuration check did not allow it [#349](https://github.com/sitespeedio/onlinetest/pull/349).
* The server measures how long each test waits in the queue and how long it runs, per location and browser (`test_queue_wait_seconds`, `test_duration_seconds`). The time in the queue is what a visitor feels and shows when a location needs another testrunner; the duration shows when a testrunner or its machine gets slower. The dashboard shows both [#348](https://github.com/sitespeedio/onlinetest/pull/348).

## 7.8.1 - 2026-12-08

### Fixed
* The HTTP metrics labelled a route without the path of its router, so the start page, the search page and the admin page were all `/`, and a result was `/:id`. Routes now have their full path, for example `/search/` and `/result/:id`. The Docker healthcheck loads the start page every 5 seconds and was counted as traffic, so on a server with few visitors the HTTP graphs showed almost only the healthcheck. The healthcheck now sends a header, and the server does not count those requests [#346](https://github.com/sitespeedio/onlinetest/pull/346).
* The database metrics named each query by the first three words of the SQL, so every SELECT was `SELECT * FROM`. Each query now has the name of the function that runs it, for example `getTest` or `saveTest`. The dashboard shows the average time of each query, which is exact also with few queries, and how many times each query ran in the last hour [#347](https://github.com/sitespeedio/onlinetest/pull/347).
* The tests per hour panels in the dashboard scaled the rate over a minute or two up to an hour, so a server with 4 tests in an hour showed peaks of 80. The panels now count the tests in the last hour [#345](https://github.com/sitespeedio/onlinetest/pull/345).

## 7.8.0 - 2026-12-07

### Added
* A Grafana dashboard for the Prometheus metrics of the server, in `grafana/onlinetest.json`: the testrunners per location, the waiting and running tests, the added, completed and failed tests, and the health of the server. The README tells how to let Prometheus read `/metrics` and what to alert on. Everyone who can open the server can read `/metrics`, so block it in your proxy on a public server [#344](https://github.com/sitespeedio/onlinetest/pull/344).

### Fixed
* The server stopped 10 seconds late on each update, so the site was down that much longer. Node.js ran as PID 1 in the container, which ignores SIGTERM, and Docker waited before it killed it. The server container now has an init process, and the server stops at once [#342](https://github.com/sitespeedio/onlinetest/pull/342).
* A test that was running when the testrunner restarted failed instead of running again. Bull gave the test to the new testrunner, but the container of the first try still had the same name, so Docker did not start the test (exit code 125). The testrunner now removes a leftover container with the same name first. The failure reason also showed Docker's "Run 'docker run --help'" line instead of the error; it now shows the error [#343](https://github.com/sitespeedio/onlinetest/pull/343).
* `test_runners_connected` was 1 for a location with any number of testrunners, and disappeared when the last one stopped. It now counts the testrunners per location and shows 0 when none is left, so you can alert on it. The test counters start at 0 when a testrunner registers, so that Prometheus also counts the first test after a restart [#344](https://github.com/sitespeedio/onlinetest/pull/344).

## 7.7.0 - 2026-12-07

### Added
* `allowLabelEdit: false` (`ALLOWLABELEDIT=false`) stops users from changing the label of a test on the search page. Everyone could change the label of every test that was added in the web GUI, and everyone sees the labels, so on a public server a stranger could write anything over other people's tests. Users can still give a label to a new test and to a rerun. The default is unchanged [#337](https://github.com/sitespeedio/onlinetest/pull/337).
* `html.urlPlaceholder` (`HTML_URLPLACEHOLDER`) sets the placeholder of the URL field on the start page, for example a URL that the server can test. Without it, the field shows the regex in `validTestDomains` as before [#336](https://github.com/sitespeedio/onlinetest/pull/336).
* `html.ogImage` (`HTML_OGIMAGE`) adds an image to the link preview in chat and on social media. Use an absolute URL: the server does not know its public address behind a proxy [#341](https://github.com/sitespeedio/onlinetest/pull/341).
* The server answers `/robots.txt` and keeps search engines away from the search page, the results, the admin page and the API. Before, they could index tests that the server removes after some days [#339](https://github.com/sitespeedio/onlinetest/pull/339).

### Changed
* When a user tries a URL that the server cannot test, the error now says "This server can't test example.com." and shows the start page intro under it, so the user sees why and what to do instead. Before, it showed the regex in `validTestDomains`, also in the page title. The new text is in all languages [#336](https://github.com/sitespeedio/onlinetest/pull/336).
* The Command line and Scripting tabs, when they are turned off, now tell the user what the feature does and that it works when you run your own server, with a link to the documentation. Before, they told every visitor which setting in `server.yaml` turns them on. The CrUX choice no longer says that it needs a key in the sitespeed.io configuration. Only the English texts changed [#338](https://github.com/sitespeedio/onlinetest/pull/338).

### Fixed
* The running page linked to five icons that do not exist, so the tab of a running test had no icon. It now uses the same icons as the other pages, also when you set your own. `/favicon.ico` was a 404 and now redirects to the icon [#340](https://github.com/sitespeedio/onlinetest/pull/340).

## 7.6.0 - 2026-12-07

### Added
* You can set each setting in `server.yaml` in `.env`. Write the path of the key in upper case, with `_` between the parts, for example `HTML_USELIGHTHOUSE=true` for `html.useLighthouse: true`. Before, a setting with an upper case letter in its name could not come from `.env`, so a Docker install had to mount its own copy of `server.yaml` to turn on, for example, Lighthouse [#332](https://github.com/sitespeedio/onlinetest/pull/332).
* The title of the page you see while a test runs now shows the host and the step: `Queued #4`, `Starting`, `3/5` for the iterations and `Report`. People keep that page open in a background tab, and before, the tab showed only the URL. `/api/status` now also returns `placeInQueue` as a number when the test waits in the queue [#335](https://github.com/sitespeedio/onlinetest/pull/335).

### Changed
* The start page has a shorter title and description that say what a test measures, and every page has Open Graph tags, so a link in chat or on social media gets a preview. The old title did not name sitespeed.io and was cut off in search results. The new texts are in English only: the other languages keep their translations [#334](https://github.com/sitespeedio/onlinetest/pull/334).
* The search, 404 and 500 pages say in their title that they belong to sitespeed.io [#335](https://github.com/sitespeedio/onlinetest/pull/335).

### Fixed
* The admin page and the error page had an empty title. The admin page asked for texts that do not exist [#334](https://github.com/sitespeedio/onlinetest/pull/334). The error page now uses the error message as its title [#335](https://github.com/sitespeedio/onlinetest/pull/335).
* A test that failed while its tab was in the background showed the same ✓ in the tab title as a test that passed. It now shows ✗ Failed [#335](https://github.com/sitespeedio/onlinetest/pull/335).

## 7.5.0 - 2026-12-06

### Added
* `HTML_INTRO` (`html.intro` in `server.yaml`) can now contain HTML, for example a link to the people who pay for the server. Before, it was shown as plain text. Only the person who sets up the server writes the text. In the Memphis theme the link looks like the links in the footer [#328](https://github.com/sitespeedio/onlinetest/pull/328).

### Changed
* The logo says "online" instead of "beta". The images in `/img` now get the same `?v=` cache buster as the CSS and JavaScript, so a browser gets a changed image right away. Before, it could keep the old image for up to a year [#329](https://github.com/sitespeedio/onlinetest/pull/329).
* Updated dependencies in the server and the testrunner, among them dotenv 18, execa 10 and js-yaml 5. js-yaml 5 reads `server.yaml` and `testrunner.yaml` the same way as before, but no longer reads YAML merge keys (`<<: *anchor`) or turns dates into dates by default. If your own configuration file uses merge keys, write the values out [#330](https://github.com/sitespeedio/onlinetest/pull/330).

### Fixed
* The server looked up queues by name in a plain object, so a location named like a built-in object property, for example `constructor`, found that property instead of no queue. Lookups now only match real queues, testrunners and locations [#331](https://github.com/sitespeedio/onlinetest/pull/331).

## 7.4.0 - 2026-12-05

### Added
* The server can sign each test, and the testrunners then run only signed tests. A test in Redis holds the sitespeed.io configuration, the script and the Docker image to run, and the testrunner ran whatever it found there. The checks for scripting, test domains and iterations are in the server, so anyone who got into Redis could make every testrunner run their own code and Docker image. In the all-in-one setup, `./deploy/update.sh` generates the secret, also for an existing install, so you do not need to do anything. In the multi-server setup, make one with `openssl rand -hex 24` and set the same `QUEUE_SECRET` in the `.env` of the server and every testrunner, the server first: a testrunner with the secret does not run tests from a server without it. Without `QUEUE_SECRET` everything works as before, and the testrunner and `update.sh` warn about it [#326](https://github.com/sitespeedio/onlinetest/pull/326).
* `REDIS_PUBLISH` sets the address where the multi-server setup publishes Redis, like `SERVER_PUBLISH` does for the server. The default is still 6379 on all interfaces. When all testrunners run on the server machine, they reach Redis in the Docker network, so set `REDIS_PUBLISH=127.0.0.1:6379`, and a firewall that stops working cannot open Redis to the internet [#325](https://github.com/sitespeedio/onlinetest/pull/325).
* Give API users a key each with `API_KEYS_<NAME>` in `.env` (`api.keys` in `server.yaml`). Then you can stop one user without changing the key for everyone, and the server logs which key added each test. `API_KEY` works as before [#327](https://github.com/sitespeedio/onlinetest/pull/327).

## 7.3.1 - 2026-12-02

### Fixed
* A failed test showed "Missing resultBaseURL setup for sitespeed.io" instead of the error, so a bad URL, a firewall or a broken mount looked like a configuration problem. The result page now shows that the test failed, with the log. `/api/status` now answers `failed` for a test where sitespeed.io failed, also when the test has a result, for example when a budget fails. Before, it answered `completed` [#323](https://github.com/sitespeedio/onlinetest/pull/323).
* A URL without a protocol, for example `www.example.com` from the API, was sent to sitespeed.io without `https://`. sitespeed.io read it as a file name and the test failed. A host that starts with "http", like `httpbin.org`, also did not get the protocol [#322](https://github.com/sitespeedio/onlinetest/pull/322).
* With more than one location, the start page listed a test type one time for each Android phone, and showed `emulatedMobile` instead of its label after you changed location. Two scripts changed the same dropdowns. Now one script does it, and it still shows only the browsers of the phone that you choose [#324](https://github.com/sitespeedio/onlinetest/pull/324).
* With `MAXITERATIONS` set, the start page offered more runs than the server accepts, and the server refused the test. The dropdown now only shows the numbers within the limit [#321](https://github.com/sitespeedio/onlinetest/pull/321).

## 7.3.0 - 2026-12-02

### Added
* The server machine in the multi-server setup can run without SeaweedFS. When your testrunners upload the results with scp, set `SITESPEED_IO_S3_ENDPOINT=` (empty) in the `.env` of the server machine too: `./deploy/update.sh --mode server` then does not start SeaweedFS and stops it if it runs, so port 9000 does not need to be open. A `.env` without the setting keeps SeaweedFS, so existing installs do not lose their result storage [#318](https://github.com/sitespeedio/onlinetest/pull/318).
* `HTML_INTRO` in `.env` (`html.intro` in `server.yaml`) shows a text under the logo on the start page, for example which domains the server can test and how long it keeps the results. It is plain text, so it cannot add HTML to the page [#320](https://github.com/sitespeedio/onlinetest/pull/320).

### Fixed
* `./deploy/update.sh` stopped before it started anything on Ubuntu 26.04 with an English locale. Ubuntu 26.04 has the Rust coreutils, where `sort` and `comm` do not agree on the order of the setting names, so the check for settings missing in `.env` failed and ended the script. The check now uses byte order [#319](https://github.com/sitespeedio/onlinetest/pull/319).

## 7.2.0 - 2026-11-30

### Added
* The testrunner uses sitespeed.io 44, and the command line picker in the web GUI knows its new options, for example the trend plugin that finds pages that get slower over time. New installs get `sitespeedio/sitespeed.io:44` from `.env.example`. An existing install keeps the sitespeed.io version in its own `.env`: update the server and the testrunners first, then change `SITESPEED_IO_CONTAINER` to `sitespeedio/sitespeed.io:44` and run `./deploy/update.sh` again [#317](https://github.com/sitespeedio/onlinetest/pull/317).

### Changed
* Command line options from the web GUI can not send the result to another host (`--opensearch`, `--webhook`), start another Geckodriver (`--firefox.geckodriverPath`) or write the trend history to another folder (`--trend.path`). These options are new in sitespeed.io 44, and the testrunner removes them like the Graphite, Slack and `binaryPath` options. Update onlinetest before you change to sitespeed.io 44, or the old testrunner lets these options through [#317](https://github.com/sitespeedio/onlinetest/pull/317).

## 7.1.0 - 2026-11-30

### Added
* A testrunner can take tests only from the API. Set `LOCATION_API_ONLY=true` in its `.env` and the web GUI does not show that location and does not accept tests for it. Use it to keep your own monitoring tests, for example the ones that send metrics to Graphite, on another machine than the tests from the users of the web GUI [#316](https://github.com/sitespeedio/onlinetest/pull/316).
* `DOCKER_BASELINEDIR` sets the directory on the testrunner machine where tests with compare keep their baselines [#315](https://github.com/sitespeedio/onlinetest/pull/315).
* More testrunners can share a location to get more capacity. The server no longer logs that as a queue collision, and the web GUI shows the location one time. The server warns if the testrunners on a location have a different setup [#316](https://github.com/sitespeedio/onlinetest/pull/316).

### Fixed
* The 7.0.0 testrunner did not start in the multi-server setup when `SITESPEEDIO_CONFIG_FILE` was not set [#315](https://github.com/sitespeedio/onlinetest/pull/315).
* Tests with compare always failed in the Docker testrunner, because Docker got the text `"$(pwd)"` as the baseline directory. A test with compare now needs `DOCKER_BASELINEDIR`, and without it the test fails with a message that tells you to set it [#315](https://github.com/sitespeedio/onlinetest/pull/315).

## 7.0.0 - 2026-11-27

Before you update, [back up PostgreSQL](deploy/PRODUCTION.md#back-up-postgresql) and follow [Upgrading to a new major version](deploy/PRODUCTION.md#upgrading-to-a-new-major-version).

**Major version because the database schema changes.** Run `server/database/migrations/002-api-tests-and-dates.sh apply` against your PostgreSQL *before* you update the server. The new server does not start until the migration is applied, and the log names the migration to run. The previous server works on the migrated schema, so migrate first and update after. The migration stores the dates with their time zone, adds an index on `added_date`, saves the connectivity of each test and records which tests came through the API. Existing dates are read as UTC, which is correct for the Docker setup. If your server ran in another time zone, old tests move by that offset, one time. New installs get the new schema automatically [#310](https://github.com/sitespeedio/onlinetest/pull/310).

**Other changes that can affect your install:**
* Command line options in the web GUI are off by default. The server ignores options sent from the GUI, because they can make the testrunner open URLs that do not match `VALID_TEST_DOMAINS`. Set `ALLOWCOMMANDLINE=true` in `.env` to turn them on [#304](https://github.com/sitespeedio/onlinetest/pull/304).
* Tests stop after 60 minutes (`TEST_TIMEOUT`, 0 turns it off), and tests from the web GUI can have at most 21 iterations (`MAXITERATIONS`) [#298](https://github.com/sitespeedio/onlinetest/pull/298).
* `VALID_TEST_DOMAINS` only applies to tests from the web GUI. Tests added through the API can test any domain, because the API key already gives full control of the test. Keep the API key secret [#307](https://github.com/sitespeedio/onlinetest/pull/307).
* The web GUI can no longer re-run tests that came through the API or change their label [#310](https://github.com/sitespeedio/onlinetest/pull/310).
* In the multi-server setup, PostgreSQL is no longer published. If you set `POSTGRESQL_HOST` to the server machine's IP on the server box, set it back to `postgresql` [#306](https://github.com/sitespeedio/onlinetest/pull/306).
* Redis gets its password from `.env`. If you changed `redis-conf/redis.conf`, restore it before you update, because the `requirepass` line is gone [#296](https://github.com/sitespeedio/onlinetest/pull/296).

### Added
* `./deploy/update.sh --domain example.com` installs onlinetest with one command: it creates `.env`, generates the passwords and sets the URLs that depend on the domain. On updates it pulls the sitespeed.io image and warns about settings in `.env.example` that are missing in `.env` [#296](https://github.com/sitespeedio/onlinetest/pull/296).
* `./deploy/update.sh --mode local` starts onlinetest on your own machine with generated secrets [#303](https://github.com/sitespeedio/onlinetest/pull/303).
* The running page shows the progress of the test: the step, the iteration, the LCP of each finished iteration and the median so far [#293](https://github.com/sitespeedio/onlinetest/pull/293).
* `MAXQUEUESIZE` limits how many tests from the web GUI can wait in a queue, so that one user cannot fill it. It is off by default and the API is not limited [#305](https://github.com/sitespeedio/onlinetest/pull/305).
* The testrunner can extend a different sitespeed.io configuration file for tests from the API (`sitespeedioApiConfigFile`), for example to send only your own tests to Graphite. The secrets stay on the testrunner [#309](https://github.com/sitespeedio/onlinetest/pull/309).
* In the multi-server setup, `SERVER_PUBLISH` sets the address and port of the server, for example `127.0.0.1:3001` behind a reverse proxy on the same machine [#311](https://github.com/sitespeedio/onlinetest/pull/311).
* A testrunner can store results without SeaweedFS, for example with scp: an empty `SITESPEED_IO_S3_ENDPOINT` turns off the upload to S3, and `DOCKER_EXTRAPARAMETERS`, `SITESPEEDIO_CONFIG_FILE` and `SITESPEEDIO_API_CONFIG_FILE` can be set in `.env` [#312](https://github.com/sitespeedio/onlinetest/pull/312).

### Changed
* Use sitespeed.io 43 [#302](https://github.com/sitespeedio/onlinetest/pull/302).
* The Scripting tab shows also when scripting is off, and explains how to turn it on [#308](https://github.com/sitespeedio/onlinetest/pull/308).
* Every container keeps at most three log files of 10 MB, so the logs no longer fill the disk [#297](https://github.com/sitespeedio/onlinetest/pull/297).
* The lockfiles are `package-lock.json`, so the Docker builds also work with npm 12 [#299](https://github.com/sitespeedio/onlinetest/pull/299).

### Fixed
* The multi-server docs locked down Redis and SeaweedFS with iptables `INPUT` rules, but Docker sends traffic to published ports past `INPUT`, so the rules blocked nothing. The docs now use the provider firewall or `DOCKER-USER` rules. If you followed the old steps, check that your ports are closed [#306](https://github.com/sitespeedio/onlinetest/pull/306).
* A request from the web GUI could skip the domain check by adding an `api.scripting` field [#307](https://github.com/sitespeedio/onlinetest/pull/307).
* The edit dialog in search could change the label of any test [#310](https://github.com/sitespeedio/onlinetest/pull/310).
* When the server or a testrunner did not use UTC, new tests looked hours old or hours in the future in the admin statistics, the check for stuck tests and retention. The connectivity of a test was never saved [#310](https://github.com/sitespeedio/onlinetest/pull/310).
* The `VALID_TEST_DOMAINS` examples matched a full URL, but the server checks only the host name, so they refused every test [#296](https://github.com/sitespeedio/onlinetest/pull/296).
* The API examples in the README used a URL as the hostname, which sitespeed.io cannot resolve [#303](https://github.com/sitespeedio/onlinetest/pull/303).

## 6.2.0 - 2026-10-23

### Changed
* The server and testrunner Docker images now use Node.js 26 [#295](https://github.com/sitespeedio/onlinetest/pull/295).

## 6.1.0 - 2026-10-22

### Changed
* Updated the vendored compare app. When both tests have several runs of the same URL, compare uses all runs and marks a change only when a Mann-Whitney U test says it is significant and it is 2% or more. Video, filmstrip, visual progress and waterfall follow one timeline, unchanged metrics are folded, and you can draw on the waterfall and save it as an image [#294](https://github.com/sitespeedio/onlinetest/pull/294).

### Fixed
* The compare page no longer allows inline scripts. It now uses the same Content Security Policy as the rest of the web GUI, which closes the exception from [#284](https://github.com/sitespeedio/onlinetest/pull/284) [#294](https://github.com/sitespeedio/onlinetest/pull/294).
* In compare, every run after the first lost its connect and SSL bars in the waterfall, and some filmstrip frames showed as broken images [#294](https://github.com/sitespeedio/onlinetest/pull/294).
* Opening compare with one test now compares its runs, instead of showing the start page with the URL filled in [#294](https://github.com/sitespeedio/onlinetest/pull/294).
* Browsers got new JavaScript and CSS only when the server version changed. A build with changed files and the same version, like a branch under test or a patched install, kept serving cached old files, and the new pages ran against old JavaScript. The cache buster is now a hash of the JavaScript and CSS content [#292](https://github.com/sitespeedio/onlinetest/pull/292).

## 6.0.0 - 2026-10-20

Before you update, [back up PostgreSQL](deploy/PRODUCTION.md#back-up-postgresql) and follow [Upgrading to a new major version](deploy/PRODUCTION.md#upgrading-to-a-new-major-version).

**Major version because scripting tests are off in the web GUI by default.** A scripting test runs Node.js code on the testrunner, so a public instance let anyone who could open it run code there. After the update the web GUI does not show the scripting tab and the server rejects scripting tests from the web form and reruns. API calls with the API key can still add them. To allow scripting tests in the web GUI again, set `disableScripting: false` in the server configuration (or `DISABLESCRIPTING=false` in `.env`). Scripting stays off in the web GUI when the setting is missing, also with your own configuration file [#286](https://github.com/sitespeedio/onlinetest/pull/286).

**Tests older than 30 days are removed from PostgreSQL.** Once a day the server removes tests older than `retention.days` (30 by default, the same as the result files in SeaweedFS), and the first pass runs a minute after the update. If you want to keep your test history, set `RETENTION_DAYS=0` in `.env` before you update, or set `RETENTION_REMOVE=data` to keep the tests in search and only clear their HAR and browsertime result. If you use your own configuration file and it has no `retention` section, nothing is removed. See [Data retention](deploy/PRODUCTION.md#data-retention).

### Added
* The server removes old test data from PostgreSQL once a day. Every test stored its HAR and browsertime result in the database forever, so the database grew without limit, while the result files in SeaweedFS already expire after 30 days. `retention.days` sets how many days to keep (0 keeps everything) and `retention.remove` is `test` (the default) to remove the whole test or `data` to keep the test in search and clear only the HAR and the browsertime result. The server removes data in small batches and never removes a test that waits or runs [#289](https://github.com/sitespeedio/onlinetest/pull/289).
* `disableScripting` has a new value `gui`, which is the default: scripting tests are off in the web GUI and on through the API. `true` turns them off everywhere and `false` turns them on everywhere. The server checks the setting for every test that it gets, so a request sent outside the web form cannot get around it. A value of `false` in `.env` now overrides the default in `server.yaml` [#286](https://github.com/sitespeedio/onlinetest/pull/286).
* The production docs show how to back up and restore PostgreSQL, and how to upgrade to a new major version, with the steps for 6.0.

### Fixed
* New installs got version 3.8.0 of the server and testrunner, from May 2026, without the security fixes in 4.x and 5.0, because `.env.example` and the README still pointed at version 3. They now point at the current major version, and the release script keeps them up to date [#290](https://github.com/sitespeedio/onlinetest/pull/290).
* `deploy/update.sh` did not give `.env` to Docker Compose. Newer Docker Compose versions only read `.env` next to the compose file, so the image tags were empty and the update stopped with `invalid reference format`.
* Pages that do not exist are answered with 404 instead of 400 [#287](https://github.com/sitespeedio/onlinetest/pull/287).
* The server closes its Redis connection after it publishes a message, instead of keeping a new connection open for each message [#288](https://github.com/sitespeedio/onlinetest/pull/288).

## 5.0.0 - 2026-10-19

**Major version because result storage changes from MinIO to SeaweedFS.** Before you update an existing deployment, edit `.env`: add `SEAWEEDFS_DOCKER_VERSION` and set `SITESPEED_IO_S3_ENDPOINT` to `http://seaweedfs:9000`. Then run `deploy/update.sh`. Results that were uploaded before the update are not moved automatically. The upgrade guide has an rclone recipe to copy them, otherwise their links stop working. The test history in PostgreSQL does not change. The compose files need Docker Compose 2.23.1 or later. See [Upgrading from MinIO to SeaweedFS](deploy/PRODUCTION.md#upgrading-from-minio-to-seaweedfs).

**The API now needs a key.** Until you set `api.key` in the server configuration (or `API_KEY` in `.env`), `POST /api/add` answers 403 and the server logs a warning at startup. Pass the key with `--api.key` when you add tests from the sitespeed.io CLI. The web GUI works with or without a key [#278](https://github.com/sitespeedio/onlinetest/pull/278).

**If you use your own reverse proxy**, add the `Content-Security-Policy: sandbox` header for results from the [reverse proxy examples](deploy/PRODUCTION.md#reverse-proxy-examples). The Caddy setup in `deploy/` sends it already [#283](https://github.com/sitespeedio/onlinetest/pull/283).

### Added
* New `disableScripting` setting (or `DISABLESCRIPTING=true` in `.env`) that turns off scripting tests. A scripting test runs Node.js code where sitespeed.io runs, so on a public instance anyone who can add a test can run code there. With the setting on, the server rejects scripting tests from the web form, the API and reruns, and the form does not show the scripting tab. It is off by default [#282](https://github.com/sitespeedio/onlinetest/pull/282).

### Fixed
* Result storage uses [SeaweedFS](https://github.com/seaweedfs/seaweedfs) instead of MinIO. The MinIO community edition is archived, gets no security patches and its images are not on Docker Hub or quay.io anymore, so a new install could not start [#215](https://github.com/sitespeedio/onlinetest/issues/215). SeaweedFS is Apache-2 licensed and does what MinIO did for us: S3 uploads from the testrunner, public read access to results and a 30 day expiry. The S3 API is still on port 9000, the `MINIO_USER`/`MINIO_PASSWORD` variables are the same and result URLs do not change. MinIO compressed html/css/js on disk; SeaweedFS does not, so results use more disk [#270](https://github.com/sitespeedio/onlinetest/pull/270).
* The storage container restarts automatically (`restart: always`) like Redis and PostgreSQL, so result links work again after a host reboot [#270](https://github.com/sitespeedio/onlinetest/pull/270).
* The API did not need a key by default, so anyone who could reach the server could add tests and choose the Docker image and the sitespeed.io configuration, including options that the web GUI blocks. The API now only accepts tests when a key is set [#278](https://github.com/sitespeedio/onlinetest/pull/278).
* The scripting test name was used as-is in the file path on the testrunner. A name with `../` or an absolute path could write the script outside the job folder, and the public form could do this without a key. Only the base name is used now [#276](https://github.com/sitespeedio/onlinetest/pull/276).
* The page shown while a test waits or runs added the test name and the job logs as HTML. A scripting test could use them to run JavaScript for everyone who opened its link. They are now added as text [#279](https://github.com/sitespeedio/onlinetest/pull/279).
* The server sent the browser to the result URL from the test's result file without a check. A test can change that file, so it could make the running page open a `javascript:` URL. Only http and https result URLs are followed now [#280](https://github.com/sitespeedio/onlinetest/pull/280).
* All JavaScript in the web GUI loads from `/js`, so the Content Security Policy no longer allows inline scripts or inline event handlers, and HTML injection cannot run JavaScript. The vendored compare app keeps the old policy on `/compare/` until the compare project removes its inline code [#284](https://github.com/sitespeedio/onlinetest/pull/284).
* Results are served from the same origin as onlinetest, and a scripting test can put its own HTML and JavaScript in its result. Caddy now sends a `Content-Security-Policy: sandbox` header with all results, so each result page gets its own origin and cannot act on the onlinetest site. The sitespeed.io report works the same in the sandbox [#283](https://github.com/sitespeedio/onlinetest/pull/283).
* Updated Express to 5.3.0 and the other server and testrunner dependencies to their latest minor and patch versions. This fixes the known advisories in `proxy-addr`, `path-to-regexp`, `body-parser` and `qs` [#277](https://github.com/sitespeedio/onlinetest/pull/277), [#281](https://github.com/sitespeedio/onlinetest/pull/281).

## 4.0.2 - 2026-09-16

### Fixed
* Pull the MinIO images from `quay.io` instead of Docker Hub. MinIO removed its images from Docker Hub after archiving the community edition, so a fresh `docker compose up` could no longer start result storage. The quay.io mirror still serves the same pinned releases, and no `.env` changes are needed. This keeps 4.x deployable until result storage moves to SeaweedFS [#270](https://github.com/sitespeedio/onlinetest/pull/270).

## 4.0.1 - 2026-05-22

### Fixed
* Compare page now renders screenshots, the filmstrip and the run video when the HAR points at a different sitespeed.io result server (e.g. wikiperformance comparing HARs that live on wikimedia.sitespeed.io). The helmet CSP only allowed `'self'` for images and — via the inherited `default-src` — for video, so the cross-origin URLs the HAR carries in `_meta.screenshot` / `_meta.filmstrip[].file` / `_meta.video` were blocked and the slots came up empty. `img-src` now also allows any `https:` origin and a new `media-src` does the same for video [#269](https://github.com/sitespeedio/onlinetest/pull/269).

## 4.0.0 - 2026-05-15

**Major bump because the database schema changes** — existing deployments must run `server/database/migrations/001-add-failure-fields.sh apply` (or the equivalent SQL by hand) against the live Postgres *before* rolling the server forward, otherwise the new `UPDATE` statements will fail. The migration is metadata-only on Postgres 11+ so it runs in milliseconds with no table rewrite.

Schema and testrunner plumbing so `/admin` can stop relying on Bull's retained-failures list as the source of truth for failed tests. No user-visible UI change yet — that lands in the follow-up that switches the Recent failures table to the database.

### Added
* New `failed_reason TEXT` and `finished_date TIMESTAMP` columns on `sitespeed_io_test_runs`. `failed_reason` is populated from three paths the DB previously knew nothing about: Bull's `global:failed` event (the testrunner threw), the queue-down submit path in `add-test.js` (Redis unreachable when the test was queued), and the result-queue path when sitespeed.io itself exits non-zero (testrunner now sends `Test runner exited with code N: <last line of stderr>`, capped at 500 chars). `finished_date` is stamped on every terminal transition, so end-to-end duration can be derived as `finished_date - added_date` and run duration as `finished_date - run_date` (which is the browsertime *start* timestamp, not finish) [#264](https://github.com/sitespeedio/onlinetest/pull/264).
* `server/database/migrations/` directory establishes the convention for schema changes against existing deployments — `setup.sql` only runs on a fresh Postgres data dir, so live databases need ALTERs applied separately. Each migration ships with a `.sh` helper (`check` / `backup` / `dry-run` / `apply` / `verify` / `rollback`) that runs `psql` inside the compose Postgres container, plus a README documenting the manual path. Existing deployments must run `001-add-failure-fields.sh apply` before rolling the server forward [#264](https://github.com/sitespeedio/onlinetest/pull/264).

## 3.8.0 - 2026-05-15

Picks up sitespeed.io 41 as the default test engine, plus a `/admin` accuracy fix and a vendored compare-bundle refresh.

### Added
* Default sitespeed.io Docker image bumped from 40 to 41 in `.env.example`. The README "Update sitespeed.io version" snippets now reference 41 / 42 as the current and next-major tags.
* Vendored compare bundle rolled to pagexray 5.0.0 (HTTP/3 detection, case-insensitive `Cache-Control` directives, `missingCompression` over-count fix). The bundle shrinks from ~28 KB to ~17 KB thanks to pagexray's switch from uglify-es to terser [#262](https://github.com/sitespeedio/onlinetest/pull/262).

### Fixed
* `/admin` "failed" pill is now a real health signal: it counts failed test runs in the last 24 h from Postgres instead of Bull's `getJobCounts()`, which was capped by `removeOnFail` and only decayed on a successful retry — so the pill accumulated weeks of stale failures and shouted "13 failed" next to activity cards that correctly showed 0 in 24 h [#261](https://github.com/sitespeedio/onlinetest/pull/261).
* Compare cookie list no longer renders domains like `.example.com\nUIDR=...` when a HAR concatenates multiple `Set-Cookie` response headers into one newline-joined value — the next cookie's name was leaking into the previous cookie's `Domain=` attribute. Picked up via the pagexray bump [#262](https://github.com/sitespeedio/onlinetest/pull/262).

## 3.7.0 - 2026-05-13

More `/admin` polish — per-queue trend lines, small motion cues, and a couple of testrunner re-registration fixes.

### Added
* Per-queue 24 h sparkline on each `/admin` queue row, independently scaled so low- and high-traffic queues both show shape [#256](https://github.com/sitespeedio/onlinetest/pull/256).
* Subtle motion on `/admin`: one-time staggered bar-chart entrance, refresh-indicator pulse, and tweened number rollups when totals change. All honour `prefers-reduced-motion` [#256](https://github.com/sitespeedio/onlinetest/pull/256).

### Fixed
* Queue defaults bumped to `removeOnComplete: 50 / removeOnFail: 100 / attempts: 2`; code-level fallbacks aligned with the yaml [#255](https://github.com/sitespeedio/onlinetest/pull/255).
* Internal queues (`testrunners`, `result`) no longer listed on `/admin` — they had no failures, no sparkline, and an inert Empty button [#258](https://github.com/sitespeedio/onlinetest/pull/258).
* Refresh indicator on `/admin` now sits in a fixed-width column so the version pill can't shift sideways each tick [#258](https://github.com/sitespeedio/onlinetest/pull/258).
* Testrunner setup duplicated on restart — registration was concatenating old + new instead of deduping [#257](https://github.com/sitespeedio/onlinetest/pull/257).
* Multi-type setups on one location (e.g. desktop + emulatedMobile) collapsed into the last entry after a restart; dedupe now keys on full setup identity, not just queue name [#259](https://github.com/sitespeedio/onlinetest/pull/259).

## 3.6.0 - 2026-05-13

More `/admin` polish: activity stats from the database and a chart of recent test volume.

### Added
* Activity stats on `/admin`: totals for the last 24 hours and 7 days plus a stacked bar chart of tests per hour over the last 24 h (completed / failed / other). Pure server-rendered SVG, cached for 60 s so the auto-refresh doesn't beat on Postgres [#252](https://github.com/sitespeedio/onlinetest/pull/252).

### Fixed
* Hide the Failed count for the internal `testrunners` and `result` queues — the number was unactionable because the queues don't appear in Recent failures [#251](https://github.com/sitespeedio/onlinetest/pull/251).
* Age labels in Recent failures now graduate to `d`/`mo` past 48 h instead of shouting `12608h ago` [#251](https://github.com/sitespeedio/onlinetest/pull/251).
* Long URLs no longer push the `/search/` results table past its container and shove the page off-centre. URL cells now wrap at any character; the form has `overflow-x: auto` as a safety net [#253](https://github.com/sitespeedio/onlinetest/pull/253).

## 3.5.0 - 2026-05-13

The `/admin` page becomes a real operator dashboard, and `/search/` gets opt-in auto-refresh.

### Added
* Health banner on `/admin`: Redis up/down, Postgres up/down, connected testrunners, totals for pending/running/failed jobs [#247](https://github.com/sitespeedio/onlinetest/pull/247).
* "Currently running" table on `/admin` — every active job with URL/script, queue, runner, and elapsed time. Runs over 10 minutes are highlighted [#247](https://github.com/sitespeedio/onlinetest/pull/247).
* "Recent failures" table on `/admin` with the error message and a one-click Retry button [#248](https://github.com/sitespeedio/onlinetest/pull/248).
* Active and Failed counts on the queue table, plus a red "no worker" badge when a queue has pending jobs but no testrunner serving it [#246](https://github.com/sitespeedio/onlinetest/pull/246).
* `/admin` auto-refreshes every 15 seconds. Pauses in background tabs [#249](https://github.com/sitespeedio/onlinetest/pull/249).
* Opt-in auto-refresh toggle on `/search/`, 60 seconds. Off by default. Pauses while any test is ticked, so Compare selections aren't lost. State remembered in `localStorage` [#250](https://github.com/sitespeedio/onlinetest/pull/250).
* `/admin` mobile layout reworked for the new tables — rows stack into name → counts → action on narrow screens [#246](https://github.com/sitespeedio/onlinetest/pull/246) [#247](https://github.com/sitespeedio/onlinetest/pull/247) [#248](https://github.com/sitespeedio/onlinetest/pull/248).

## 3.4.0 - 2026-05-13

A round of server-side hardening, operator-experience work, and small UI fixes.

### Security
* Stop logging and echoing back invalid API keys. `validateKey` used to write the rejected value to the server log and return it in the 403 response body, so typos and stale secrets piled up in log aggregation. The log line is now `Invalid API key supplied` (no value, no length) and the response carries a single "Invalid API key." message in every locale [#242](https://github.com/sitespeedio/onlinetest/pull/242).
* Close two XSS vectors that the recent UI work uncovered:
  * The error page rendered captured Bull job logs as raw HTML (`!{logs.join('<br>')}`) — a tested URL whose response leaked `<script>` into the logs could land an XSS on whoever opened the error page. Logs now render in a `<pre>` with escaped content.
  * The search results table built `onclick="addToSearch('label:${test.label}')"` and similar per-row handlers via string concatenation. A single apostrophe in a label or URL broke out of the JS string. Every row action now carries `data-add` / `data-rerun-*` attributes and one delegated `click` listener at the top of the page dispatches to the existing helpers. No user value reaches an inline JS string anymore [#242](https://github.com/sitespeedio/onlinetest/pull/242).
* Enforce a defense-in-depth CSP (`default-src 'self'`; `script-src` / `style-src` allow `'unsafe-inline'` transitionally because pug templates still ship inline blocks; `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`) and re-enable HSTS. Both were disabled previously [#242](https://github.com/sitespeedio/onlinetest/pull/242).
* Block sensitive sitespeed.io flags from the GUI's "Command line args" tab. The user-supplied extras textarea used to forward arbitrary flags to the testrunner with only `--verbose` filtered. A GUI submission could load plugin / JS code (`--plugins.add`, `--browsertime.preScript`), run any binary as the browser (`--browsertime.chrome.binaryPath`), redirect HARs and metrics to an attacker-controlled destination (whole `--graphite.*` / `--s3.*` / `--gcs.*` / `--scp.*` / `--slack.*` / `--matrix.*` / `--datadog.*` / `--influxdb.*` namespaces), or read arbitrary files via `--config`. A denylist now drops these tokens (and their value arguments) before they reach sitespeed.io, and `/sitespeed-help.json` filters the same set so the CLI picker stops suggesting them (277 → 187 entries). API submissions (which pass a `userConfig` object, not extras) are deliberately untouched [#241](https://github.com/sitespeedio/onlinetest/pull/241).

### Added
* **Connected testrunners** table on `/admin` showing hostname, location, the setup each machine serves, and a fresh / stale "last seen" badge. Each testrunner publishes a heartbeat on the existing `testrunners` Bull queue every 30 s; the server tracks `lastSeenAt` per runner and prunes anything quiet for >120 s, so crashed runners (OOM, host reboot, `docker kill`) drop off the admin page within ~2 minutes instead of haunting the metrics gauge forever. When two runners pick the same `LOCATION_NAME` + `deviceId`, the server logs a clear `Testrunner queue collision: hostA and hostB both claim queue X. Change LOCATION_NAME (or deviceId) on one of them.` — the registration still goes through so existing deployments don't break, but the collision is no longer silent [#244](https://github.com/sitespeedio/onlinetest/pull/244).
* `deploy/PRODUCTION.md` gets an "Adding a third (or Nth) testrunner" section with three concrete troubleshooting cases: not registering, stale row, queue collision [#244](https://github.com/sitespeedio/onlinetest/pull/244).
* **Compare workflow on `/search/`**: the column over the per-row checkbox is now its own `Compare` header (split out from the generic "Actions"), a one-line helper below the table explains the affordance, and each checkbox carries an `aria-label` / `title` of "Select this run to compare with another". The Compare button itself starts disabled, gates submission until exactly two completed runs are ticked (a third tick is refused — the unchecked boxes go disabled when the limit is hit), and shows a transient inline message on a premature click ("Select 1 more test to enable Compare." / "Select 2 completed tests above first.") via `aria-disabled` + a polite `aria-live` region [#240](https://github.com/sitespeedio/onlinetest/pull/240).
* `deploy/update.sh` — a single operator command that pulls the latest images, restarts services with `up -d --remove-orphans`, prints `docker compose ps`, and tails logs for 10 seconds so first-boot errors land in the same terminal. `--mode {all-in-one|server|testrunner}` picks the right production compose file; `--version X.Y.Z` rewrites `SITESPEED_IO_SERVER_VERSION` / `SITESPEED_IO_TESTRUNNER_VERSION` in `.env` atomically before pulling. `PRODUCTION.md` is updated to call the helper in every place it used to spell out the compose invocation by hand.
* `.env.example` is now the single source of truth for every variable any compose file reads (dev or production). New header walks through the three deployment shapes, and the previously-undocumented `DOMAIN` variable (used by the Caddy single-server compose for automatic HTTPS) is included. `PRODUCTION.md` drops its inline env-var snippets and points at `.env.example` so the two can't drift.

### Fixed
* `SIGTERM` / `SIGINT` now actually drain in-flight HTTP requests before the process exits. The previous shutdown chain ended at `this.app.close()` on the Express app object (no such method exists), so the HTTP server was never told to stop — it just disappeared when `process.exit(0)` fired a few lines later, killing in-flight requests mid-response. The web server now keeps the real `http.Server` reference and calls `close()` on it; a configurable `server.shutdown.timeoutMs` (default 30 s) caps the drain and falls back to `closeAllConnections()` after the deadline. A second signal during shutdown short-circuits to immediate exit for operators who'd rather not wait [#243](https://github.com/sitespeedio/onlinetest/pull/243).
* Custom hero / navbar logo overrides now use whatever dimensions the operator sets in `html.logo.*`. Two hardcoded `aspect-ratio: 90.488 / 19.543` / `aspect-ratio: 123 / 25.375` CSS rules were forcing every logo back to the bundled SVG's proportions [#239](https://github.com/sitespeedio/onlinetest/pull/239).
* The analyze button on the Extras tab no longer sits a few pixels lower than on the other tabs. `#extras .control` was applying `padding: 4px 0` to the submit button's wrapper as well as to the intended checkbox rows; scoped to `.extras-fieldset .control` so only the diagnostics checkboxes get the extra spacing [#239](https://github.com/sitespeedio/onlinetest/pull/239).
* Footer spacing: removed the duplicate `&nbsp;` before "version" and added one between the trailing dash and "AGPLv3", so the footer now reads "©sitespeed.io  2026 - version X.Y.Z - AGPLv3" with consistent spacing [#239](https://github.com/sitespeedio/onlinetest/pull/239).
* Search help panel: tighter copy. "You can combine your search commands. To find a test for a URL, date and browser you can search like this" is now "Combine commands to narrow your search. Example". The "Find tests by …" preamble that repeated on every line is gone — each command now leads with its field name and (where applicable) the allowed values [#239](https://github.com/sitespeedio/onlinetest/pull/239).

## 3.3.1 - 2026-05-12

### Fixed
* Filmstrip 404s in the compare view, again — the 3.3.0 pass still constructed frame URLs on a fixed 100 ms cadence inside `(FirstVisualChange, LastVisualChange)`, which broke whenever visual progress sat flat between two boundaries (the expected JPGs were never written to disk). The vendored compare bundle now reads frame timestamps straight from `_visualMetrics.VisualProgress` — one JPG per VP sample, named after that exact ms — and lets the existing 100 ms padding step forward-fill the uniform grid, so the rendered strip still reads "nothing happened for 2 s" differently from "everything changed in 50 ms" [#238](https://github.com/sitespeedio/onlinetest/pull/238).

## 3.3.0 - 2026-05-12

### Added
* Refreshed the vendored compare bundle with a sharing pass, accurate transfer-size diffs and style recalculation visibility:
  * **Share action** in the result header. When both HARs were fetched from URLs it copies a share link the recipient can open to see the same comparison; otherwise it downloads a single JSON bundle with both HARs embedded, which the start page accepts via drop or paste.
  * **Request diff now reports transfer size**, not the HAR spec's `bodySize` (which is decoded body length and often `-1`/unknown). Prefers `_transferSize` (real bytes over the wire when Chrome / sitespeed.io / WPT recorded it), falls back to `bodySize > 0`, then `content.size > 0`. The byte deltas no longer under-report compressed payloads. Heading now reads "Request/response transfer size difference".
  * **Style recalc rows** in the page-x-ray "Render blocking" section, sourced from the new pagexray 4.5.0 field — how many elements the browser re-styled and how long it spent before FCP and LCP. A real lever for regression hunting that previously didn't show up anywhere.
  * **Render blocking section polish**: blocking-count labels now say "...blocking requests" so the unit is explicit (they used to read like ambiguous measurements), and Style recalc rows render before the request counts so the actual work reads first.

### Fixed
* Filmstrip and Visual Progress thumbnails no longer 404 — frame timestamps are now derived from the same `_visualMetrics.VisualProgress` change points sitespeed.io's own report uses, matching the cadence sitespeed.io actually wrote to disk.
* Millisecond timings in the page-x-ray diff are rounded to whole ms — the new recalc duration field reports sub-ms precision ("17.099 ms") that's noise at this scale.
* "Switch HAR" and run-dropdown changes preserve the previous source URLs / config / stripVersion choice, so the Share UI doesn't downgrade from "Copy share link" to "Download bundle" on every toggle.

## 3.2.0 - 2026-05-12

### Added
* Refreshed the vendored compare bundle to pick up the upstream regression-spotting pass:
  * Page-x-ray table gets a Δ column (red regressions, green improvements, grey "no change") and a per-section colour scheme. A new "Only differences" chip in the column header hides rows where nothing actually moved.
  * CPU "time spent by category" and "events" disclosure rows are now proper sub-tables with their own Δ column.
  * Filmstrip is a single rail of columns with HAR1 stacked over HAR2 at the same timestamp, padded onto a 100 ms grid. HAR1 cells get a blue stripe + "1" badge, HAR2 cells get orange + "2" so the eye lands on the right row without consulting the legend. Columns where the two HARs disagree on visual progress get an amber/red border.
  * Final-screenshot captures grow to ~460 px wide; clicking any thumbnail (capture or filmstrip frame) opens it in an in-page lightbox instead of kicking the user to a new tab.
  * Visual Progress chart gets vertical guide lines at FVC / FCP / LCP / Speed Index for each HAR, colour-coded per metric.
  * Waterfall card gets a "Side by side" toggle that swaps the blend-overlay for a 2-column grid.
  * Accessibility baseline: skip-to-content link, universal `:focus-visible` ring, `<main>` and `<nav>` landmarks, table caption, ARIA labels on every interactive control, alt text on capture images, `prefers-reduced-motion` honoured.
  * Action chips ("Switch", "Only differences", "Side by side", per-column "Upload") now have proper breathing room and consistent alignment.

## 3.1.1 - 2026-05-12

### Fixed
* Filmstrip and Visual Progress thumbnails no longer point at non-existent screenshots. The frame timestamps are now derived from `_visualMetrics.VisualProgress` change points — the authoritative list of frames sitespeed.io actually wrote to disk — instead of speculating a 100 ms grid that breaks on runs with a flat visual-progress stretch [#235](https://github.com/sitespeedio/onlinetest/pull/235).

* Theme and admin CSS now cache-bust on each release via `?v=<server-version>` stamped on the `<link rel="stylesheet">` hrefs. Previously a patch release that only touched the theme CSS could sit in browser caches until the unrelated 30-day cache header expired [#234](https://github.com/sitespeedio/onlinetest/pull/234).

## 3.1.0 - 2026-05-12

## Added
* The GUI skin can now be picked via `HTML_THEME` in `.env` (`console` or `memphis`); maps to `html.theme` in `server.yaml`. Works for both local development and Docker [#233](https://github.com/sitespeedio/onlinetest/pull/233).
* Refreshed the vendored compare bundle [#230](https://github.com/sitespeedio/onlinetest/pull/230) [#231](https://github.com/sitespeedio/onlinetest/pull/231):
  * Filmstrip section is back — works for sitespeed.io HARs (frame URLs are derived from `_meta.screenshot` at 100 ms intervals between FirstVisualChange and LastVisualChange), with a modern two-rail layout (HAR1 above HAR2, lazy-loaded thumbnails, time captions).
  * Visual Progress chart shows a thumbnail strip per HAR below the curve, aligned to the same time axis.
  * Hover a waterfall row to see the full request URL in a floating tooltip; the tooltip follows whichever HAR is currently more visible as the blend slider moves.
  * `?compare=1&har1=URL` autoload now picks page 1 for HAR2 on multi-page HARs (was silently rendering identical panels).
  * Internals: Template7 and the FileDropJS / zlib.js / normalize.css vendored libs are gone — replaced with native template literals, native dragover/drop, native `DecompressionStream`, and a minimal inline reset. ~1 000 fewer lines of vendored JS.
  * Classic script src URLs are now build-stamped (`?v=<buildId>`) so a deploy reaches every visitor on the next page load.
* Memphis search badges for completed / failed tests now use the same coloured-pill treatment the Console theme already had (pastel-fill, ink border, sticker shadow) instead of plain coloured text [#233](https://github.com/sitespeedio/onlinetest/pull/233).

### Fixed
* Blank log stream on the running page after the in-memory queue lookup misses (the page would load, sit silent, then jump to the result on completion). `/api/status/:id` now falls back to deriving the queue from the DB row, the same shape the `/result/:id` fix landed for in 3.0.3 [#229](https://github.com/sitespeedio/onlinetest/pull/229).
* `npm start --prefix server` and `npm start --prefix testrunner` couldn't find the project-root `.env` because npm switches cwd to the package directory and `dotenv/config` only looks there. Both `config.js` files now anchor dotenv to the project root explicitly; Docker is unaffected (env vars come from `docker-compose`'s `env_file`) [#232](https://github.com/sitespeedio/onlinetest/pull/232).

## 3.0.3 - 2026-05-11

### Fixed
* Fix spinning /result page when a queued test is in active state [#228](https://github.com/sitespeedio/onlinetest/pull/228).

## 3.0.2 - 2026-05-11

### Fixed
* Shorten the URL input placeholder so the allowed-domain regex hint fits on narrower viewports [#227](https://github.com/sitespeedio/onlinetest/pull/227).

## 3.0.1 - 2026-05-11

###  Fixed
* Show the configured `allowedDomain` regex in the URL input placeholder so users can see which URLs are accepted [#225](https://github.com/sitespeedio/onlinetest/pull/225).
* Fix broken status polling and missing fonts on the running page [#226](https://github.com/sitespeedio/onlinetest/pull/226).

## 3.0.0 - 2026-05-11

The 3.0.0 release replaces the Bulma-based GUI with a hand-written design system and ships two configurable themes. The API and database schema are unchanged.

### Upgrading from 2.X to 3.0
* If you have custom CSS in `html.css.override` that targets Bulma classes (e.g. `.button.is-primary`, `.notification.is-success`), it will need to be rewritten — Bulma is no longer loaded.
* Pick a theme via `html.theme` in `server.yaml`: `console` (engineering-grade light/dark dashboard, default) or `memphis` (playful pastel sticker design). Existing setups default to `console`.

### Added
* Collect metrics from the server and make it available for Prometheus [#213](https://github.com/sitespeedio/onlinetest/pull/213).
* New API endpoint to retrieve the full Browsertime JSON for a completed test via `GET /api/result/:id` [#217](https://github.com/sitespeedio/onlinetest/pull/217).
* Two configurable GUI themes: `console` (default) and `memphis`, selected via `html.theme` in server.yaml [#224](https://github.com/sitespeedio/onlinetest/pull/224).
* Lazy-load the Ace editor so it only fetches when the Scripting tab is opened; first paint of the start page drops by roughly 700 KB [#224](https://github.com/sitespeedio/onlinetest/pull/224).
* Searchable picker of all sitespeed.io CLI flags in the Command line tab [#224](https://github.com/sitespeedio/onlinetest/pull/224).
* Significant accessibility improvements: skip links, real labels, ARIA tablist with arrow-key navigation, modal focus trap, role attributes, aria-current on nav, aria-busy/aria-live on the running page, ≥44 px touch targets, prefers-reduced-motion, `/`-to-focus and ⌘↵-to-submit shortcuts [#224](https://github.com/sitespeedio/onlinetest/pull/224).
* Added step-security/harden-runner to all GitHub Actions workflows [#222](https://github.com/sitespeedio/onlinetest/pull/222).

### Changed
* Replaced the Bulma CSS framework with a hand-written design system — drops ~250 KB of vendor CSS. Custom CSS overrides targeting Bulma classes will need to be rewritten [#224](https://github.com/sitespeedio/onlinetest/pull/224).
* Default sitespeed.io Docker image bumped from 39 to 40 in `.env.example`.
* Pinned GitHub Actions to specific commit SHAs for supply-chain security [#220](https://github.com/sitespeedio/onlinetest/pull/220).
* Switched the API Docker workflow's harden-runner egress policy to `block` [#223](https://github.com/sitespeedio/onlinetest/pull/223).

### Fixed
* Smarter URL matching in scripting validation: now handles both single and double quotes, and whitespace inside `commands.measure.start(...)` / `commands.navigate(...)` calls [#211](https://github.com/sitespeedio/onlinetest/pull/211).
* Better error handling in the API result endpoint [#218](https://github.com/sitespeedio/onlinetest/pull/218).

## 2.0.0 - 2026-01-22

With the 2.0.0 release we combine the changelog for the server/testrunner and simplifying the releases. They will now be released with the same release number. If you want to find the old CHANGELOG entries, scroll down in this file.

The 2.0.0 release has some breaking changes. The goal with the release is to make the setup more solid. There's been no database changes or setup changes for the server however the docker compose files has been cleaned up and the way of starting the services has changed.

The README.md file is updated new documentation. There's a couple of new things:
* The docker compose file has been splitted into three:
  * The dependencies (Redis, Minio and PostGreSQL)
  * The server
  * The testrunner
* We use Redis by default (instead of KeyDB)
* You should use a .env file for your setup

### Upgrading from 1.X release to 2.0
// Coming soon

### Changed
* Rename defaulLocale configuration to locale [#178](https://github.com/sitespeedio/onlinetest/pull/178). If you used `localization:defaultLocale` that is now `localization:locale`.
* Updated minio to latest release. There are some changes on startup so check the PR and update your docker compose accordingly [#163](https://github.com/sitespeedio/onlinetest/pull/163).
* Switched to default use Redis instead of KeyDB since Redis is Open Source again [#169](https://github.com/sitespeedio/onlinetest/pull/169).
* Reworked the docker compose files [#200](https://github.com/sitespeedio/onlinetest/pull/200) [#202](https://github.com/sitespeedio/onlinetest/pull/202) [#203](https://github.com/sitespeedio/onlinetest/pull/203)
* Always use .env if it exists for both the server and the testrunner (and the compose files) [#190](https://github.com/sitespeedio/onlinetest/pull/190).

### Fixed
* Make sure the configuratiomn (nconf) is never accessed before configuration files is read [#177](https://github.com/sitespeedio/onlinetest/pull/177).
* Bump Postgres to latest version [#172](https://github.com/sitespeedio/onlinetest/pull/172)
* Fix correct path to scripting file [#167](https://github.com/sitespeedio/onlinetest/pull/167).
* Update to sitespeed.io 39 [#171](https://github.com/sitespeedio/onlinetest/pull/171).
* Use Trixie as base image [#185](https://github.com/sitespeedio/onlinetest/pull/185).
* Simplify how we do releases [#206](https://github.com/sitespeedio/onlinetest/pull/206)
* The webserver port was hardcoded, fixed in [#204](https://github.com/sitespeedio/onlinetest/pull/204).
* Renamed the default yaml files for server and testrunner [#199](https://github.com/sitespeedio/onlinetest/pull/199)

### Added
* Docker containers now uses NodeJS 24 [#173](https://github.com/sitespeedio/onlinetest/pull/173).
* German translations, thank you [Tobi](https://github.com/WBT112) for PR [#174](https://github.com/sitespeedio/onlinetest/pull/174).
* Translations: Arabic, Bengali, Spanish, French, Hindi, Portuguese, Russian, Urdu, Simplified Chinese thank you [Tobi](https://github.com/WBT112) for PR [#181](https://github.com/sitespeedio/onlinetest/pull/181).
* Basic Auth for admin now uses .env file and will warn in the logs if no auth is setup [#205](https://github.com/sitespeedio/onlinetest/pull/205).

## Old server changelog

## 1.7.1 - 2025-10-23
### Fixed
* Fix for the search qyuery parameter [#162](https://github.com/sitespeedio/onlinetest/pull/162).

## 1.7.0 - 2025-10-22
### Added
* Updated dependencies (too many PRs).
* Update to NodeJS 22 [#155](https://github.com/sitespeedio/onlinetest/pull/155)

## 1.6.5 - 2025-03-11
### Fixed
* And another fix for script names [#146](https://github.com/sitespeedio/onlinetest/pull/146).

## 1.6.4 - 2025-03-10
### Fixed
* Another fix for showing the script name [#145](https://github.com/sitespeedio/onlinetest/pull/145).

## 1.6.3 - 2025-03-10
### Fixed
* Show only the script name and not the full path [#144](https://github.com/sitespeedio/onlinetest/pull/144).

## 1.6.3 - 2025-02-13
### Fixed
* There was a bug that when you tried to change the URL after you edited a test with a script, you couldn't change the URL [#142](https://github.com/sitespeedio/onlinetest/pull/142).

## 1.6.2 - 2025-02-12
### Fixed
* Another label fix.

## 1.6.1 - 2025-02-12
### Fixed
* Guard against empty labels when changing labels [#141](https://github.com/sitespeedio/onlinetest/pull/141).

## 1.6.0 - 2025-02-12
### Added
* Add functionality to: edit/add alias to a finished test, rerun a test with the exact same configuration and change the URL of a test and rerun with the same configuration [#137](https://github.com/sitespeedio/onlinetest/pull/137).
* You can now configure which favicons that is used [#140](https://github.com/sitespeedio/onlinetest/pull/140).

### Fixed
* Update to latest sitespeed.io/log [#138](https://github.com/sitespeedio/onlinetest/pull/138).

## 1.5.0 - 2025-02-07
### Added
* Changed default text size to medium from large [#135](https://github.com/sitespeedio/onlinetest/pull/135) and [#136](https://github.com/sitespeedio/onlinetest/pull/136).

## 1.4.0 - 2025-02-04
### Added
* Make sure completed tests are linked to the result [#132](https://github.com/sitespeedio/onlinetest/pull/132).
* When hover the result link, show when the test was added, when it run and the connectivity [#133](https://github.com/sitespeedio/onlinetest/pull/133).

## 1.3.0 - 2025-01-30
### Added
* Add link to active test in search [#129](https://github.com/sitespeedio/onlinetest/pull/129).

## 1.2.0 - 2025-01-30
### Added
* You can now search by status. `status:completed`.  [#128](https://github.com/sitespeedio/onlinetest/pull/128).
* Add colors to failure/completes in search results [#127](https://github.com/sitespeedio/onlinetest/pull/127).

### Fixed
* Make sure failing tests with a result is accessible [#126](https://github.com/sitespeedio/onlinetest/pull/126).

## 1.1.3 - 2025-01-27
### Fixed
* Fix: failed rerun tests could get stuck in waiting state [#123](https://github.com/sitespeedio/onlinetest/pull/123).

## 1.1.2 - 2025-01-27
### Fixed
* Fix: rerun for Android picked the wrong queue [#122](https://github.com/sitespeedio/onlinetest/pull/122).

## 1.1.1 - 2025-01-26
### Fixed
* Fix click on location for search [#121](https://github.com/sitespeedio/onlinetest/pull/121).

## 1.1.0 - 2025-01-25
### Added
* You can now re-run a test using the re-run button in the search result. Also hover over the result buttons to see what you can do [#120](https://github.com/sitespeedio/onlinetest/pull/120)

### Fixed
* Use the latest version of the log package [#118](https://github.com/sitespeedio/onlinetest/pull/118).
* Better error logging [#119](https://github.com/sitespeedio/onlinetest/pull/119).
* Fix broken compare button [#120](https://github.com/sitespeedio/onlinetest/pull/120)
* Replace intel log with sitespeed.io log [#117](https://github.com/sitespeedio/onlinetest/pull/117)
* Update following dependencies: compression 1.7.5, execa 9.5.2, Pg 8.13.1, bull  4.16.5 and  helmet 8.0.0.

## 1.0.1 - 2024-12-06
### Fixed
* Fixed the release flow so the Docker containers get the correct tag.

## 1.0.0 - 2024-12-06
Hello and welcome to 1.0.0! In this release we aim to make it easier to run the full setup in Docker!

### Breaking change
With the release of 1.0.0 we makes it possible to configure sitespeed.io with the server/testrunner.yml file [#92](https://github.com/sitespeedio/onlinetest/pull/92).

That makes things so much easier when doing a default setup. However with this change we also retire the *config/sitespeed.json* configuration on the server. If you used that, you need to move that configuration to the yaml file for the server.

To start the server and a test runner locally on your machine you use docker compose:
```docker compose -f docker-compose.yml -f docker-compose.app.yml up```

If you only wants to start the dependencies:
```docker compose -f docker-compose.yml up```

When you run the dockerised version of the testrunner, the default setup use the last major version of sitespeed.io.

### Added
* A new Docker setup [#95](https://github.com/sitespeedio/onlinetest/pull/95)

## 0.4.5 - 2024-09-24
### Fixed
* Express 5.0.0 [#86](https://github.com/sitespeedio/onlinetest/pull/86).
* Update body parser [#88](https://github.com/sitespeedio/onlinetest/pull/88).
* Bull 4.16.3 [#87](https://github.com/sitespeedio/onlinetest/pull/87)

## 0.4.2 - 2024-09-09
### Fixed
* Device id was broken in the front end [#80](https://github.com/sitespeedio/onlinetest/pull/80) and [#81](https://github.com/sitespeedio/onlinetest/pull/81).
* The internal configuration was broken in the way that removing/adding testrunners failed removing correct configurations [#84](https://github.com/sitespeedio/onlinetest/pull/84). This fix also needs [#83](https://github.com/sitespeedio/onlinetest/pull/83) in the testrunners.

## 0.4.1 - 2024-08-23
### Fixed
* Fix bug so you can choose emulated mobile in GUI [#76](https://github.com/sitespeedio/onlinetest/pull/76).

## 0.4.0 - 2024-08-02
### Added
* Merged slug/label column in search result [#68](https://github.com/sitespeedio/onlinetest/pull/68)
* Make it possible to choose container that runs the test, using the API [#69](https://github.com/sitespeedio/onlinetest/pull/69/)

## 0.3.2 - 2024-07-15
### Fixed
* Upgrade to Bull 4.15.1 [#57](https://github.com/sitespeedio/onlinetest/pull/57).
* Default to max 50 finished jobs in the queue [#58](https://github.com/sitespeedio/onlinetest/pull/58).
* Update dev dependencies like ESLint 9 [#62](https://github.com/sitespeedio/onlinetest/pull/62).
* Update DayJS 1.11.11 [#63](https://github.com/sitespeedio/onlinetest/pull/63)
* Make sure all uncaught errors are caught [#64](https://github.com/sitespeedio/onlinetest/pull/64)
* Add a keydb configuration file [#56](https://github.com/sitespeedio/onlinetest/pull/56)

## 0.3.1 - 2024-06-29
### Fixed
* If the queue system is down when you add a new test, make sure the status of the test in the database is failed [#50](https://github.com/sitespeedio/onlinetest/pull/50).
* If the queue is not up when you access the start page, make sure that at least after X seconds you get a error page [#53](https://github.com/sitespeedio/onlinetest/pull/53).


## 0.3.0 - 2024-06-28
### Added
* search: Make label configurable in search result [#46](https://github.com/sitespeedio/onlinetest/pull/46).
* search: Make run date readable [#45](https://github.com/sitespeedio/onlinetest/pull/45).
* Show version number in footer and API [#44](https://github.com/sitespeedio/onlinetest/pull/44).

## 0.2.1 - 2024-06-27
### Fixed
* Search: Fix for searching for test type [#42](https://github.com/sitespeedio/onlinetest/pull/42).

## 0.2.0 - 2024-06-27
### Added
* Search: Add a clear search field button and make location and test type linkable in search result [#39](https://github.com/sitespeedio/onlinetest/pull/39).
* Search: Show 100 search result as default and make it configurable [#38](https://github.com/sitespeedio/onlinetest/pull/38).
* Search: Add last hour search button [#40](https://github.com/sitespeedio/onlinetest/pull/40)
* Search: Make it confirable to see the slug column in search result [#41](https://github.com/sitespeedio/onlinetest/pull/41)

## 0.1.0 - 2024-06-26
### Added
* Make removeOnComplete and removeOnFail in the queue configurable. If  you run a large installation with many many tests, you may want to increase the number of tests that will continue to live in the queue after the test has completed (removeOnComplete) [#36](https://github.com/sitespeedio/onlinetest/pull/36).
* Make attempts (number of tries if a test fail) configurable. By default there is one try [#37](https://github.com/sitespeedio/onlinetest/pull/37).

## 0.0.8 - 2024-06-26
### Fixed
* Update to PG 8.12.0 [#34](https://github.com/sitespeedio/onlinetest/pull/34).
* Update to Bull 4.14.0 [#32](https://github.com/sitespeedio/onlinetest/pull/32)
* Only keep 200 of latest completed job in the queue (make this configurable in the future) [#33](https://github.com/sitespeedio/onlinetest/pull/33).

## 0.0.7 - 2024-06-20
### Fixed
* Only link to the search result when we actually have a result [#26](https://github.com/sitespeedio/onlinetest/pull/26).

## 0.0.6
### Fixed
* Fix: Make sure that when passing on scripts using the API, only script and not the script name is validated [#25](https://github.com/sitespeedio/onlinetest/pull/25).

## 0.0.5
### Fixed
* Doing a search there's a lot of data passed around. With [#24](https://github.com/sitespeedio/onlinetest/pull/24) we only pass on data that is showed on the result page.

## 0.0.4
### Fixed
* Make sure URLs are kept as is in the database and when sent to the testrunner [#22](https://github.com/sitespeedio/onlinetest/pull/22). This makes sense so your test can keep running as before when you move your tesing to server/testrunner.

## 0.0.3 -  2024-06-04
### Fixed
* Updated to Pug 3.0.3 [#12](https://github.com/sitespeedio/onlinetest/pull/12).

## 0.0.2 -  2024-06-02
### Fixed
* Catch if the configured regular expression is broken [#7](https://github.com/sitespeedio/onlinetest/pull/7).
* Make sure API submited tests also uses the default sitespeed.io configuration configured on the server [#9](https://github.com/sitespeedio/onlinetest/pull/9).

## 0.0.1 - 2024-05-29

Welcome to the first release of the sitespeed.io server!

### Added
* Basic functionality.

## Old testrunner changelog

## 1.2.1 - 2025-10-31
### Fixed
* Tests running in the Docker container has the wrong path to the scripting file [#167](https://github.com/sitespeedio/onlinetest/pull/167).

## 1.2.0 - 2025-10-22
### Added
* Update to sitespeed.io 38 [#158](https://github.com/sitespeedio/onlinetest/pull/158)
* Update to NodeJS 22 [#155](https://github.com/sitespeedio/onlinetest/pull/155)
### Fixed
* Updated dependencies (too many PRs).

## 1.1.0 - 2025-02-12
### Added
* Updated to sitespeed.io 36 as default version [#134](https://github.com/sitespeedio/onlinetest/pull/134).

### Fixed
* Use latest version of sitespeed.io/logs [#138](https://github.com/sitespeedio/onlinetest/pull/138).
* Safer trap for WPR processes when running NodeJS Testrunner [#139](https://github.com/sitespeedio/onlinetest/pull/139).

## 1.0.7 - 2025-02-04
### Fixed
* Fix to make sure WPR always is killed whatever happens [#131](https://github.com/sitespeedio/onlinetest/pull/131).

## 1.0.6 - 2025-01-31
### Fixed
* Disable verbose logging from GUI [#130](https://github.com/sitespeedio/onlinetest/pull/130).

## 1.0.5 - 2025-01-30
### Fixed
* Make sure failing tests with a result is accessible [#126](https://github.com/sitespeedio/onlinetest/pull/126).

## 1.0.4 - 2025-01-25
### Fixed
* Replace Intel log with @sitespeed.io/log [#117](https://github.com/sitespeedio/onlinetest/pull/117).

## 1.0.3 - 2024-12-18
### Fixed
* Fix killing WebPageReplay correctly and correct path to WebPageReplay files [#108](https://github.com/sitespeedio/onlinetest/pull/108).

## 1.0.2 - 2024-12-18
### Fixed
* Fix broken path to the WebPageReplay script when running as npm package and fix so you also can run desktop test using WebPageReplay when you use npm [#107](https://github.com/sitespeedio/onlinetest/pull/107).

## 1.0.1 - 2024-12-06
### Fixed
* Fixed the release flow so the Docker containers get the correct tag.

## 1.0.0 - 2024-12-06
Hello and welcome to 1.0.0! In this release we aim to make it easier to run the full setup in Docker!

### Breaking change
With the release of 1.0.0 we makes it possible to configure sitespeed.io with the server/testrunner.yml file [#92](https://github.com/sitespeedio/onlinetest/pull/92).

That makes things so much easier when doing a default setup. However with this change we also retire the *config/sitespeed.json* configuration on the server. If you used that, you need to move that configuration to the yaml file for the server.

To start the server and a test runner locally on your machine you use docker compose:
```docker compose -f docker-compose.yml -f docker-compose.app.yml up```

If you only wants to start the dependencies:
```docker compose -f docker-compose.yml up```

When you run the dockerised version of the testrunner, the default setup use the last major version of sitespeed.io.

### Added
* A new Docker setup [#95](https://github.com/sitespeedio/onlinetest/pull/95)

## 0.5.6 - 2024-09-24
### Fixed
*  Bull 4.16.3 [#87](https://github.com/sitespeedio/onlinetest/pull/87)

## 0.5.3 - 2024-08-02
### Fixed
* Correctly set the hostname in the configuration file [#83](https://github.com/sitespeedio/onlinetest/pull/83).

## 0.5.2 - 2024-08-02
### Fixed
* Fix a bug setting the baseline for compare plugin [#71](https://github.com/sitespeedio/onlinetest/pull/71).

## 0.5.1 - 2024-08-02
### Fixed
* Correct version in package.json

## 0.5.0 - 2024-08-02
### Added
* When running compare plugin tests using Docker, set the baseline directory automatically [#70](https://github.com/sitespeedio/onlinetest/pull/70)
* * Make it possible to choose container that runs the test, using the API [#69](https://github.com/sitespeedio/onlinetest/pull/69/)

## 0.4.1 - 2024-07-30
### Fixed
* Log testrunner version on startup [#67](https://github.com/sitespeedio/onlinetest/pull/67).

## 0.4.0 - 2024-07-30
### Added
* Made it possible to map a baseline directory in Docker so you can run compare plugin tests [#66](https://github.com/sitespeedio/onlinetest/pull/66).

## 0.3.3 - 2024-07-30
### Fixed
* Fix for running WebPageReplay [#65](https://github.com/sitespeedio/onlinetest/pull/65).

## 0.3.2 -2024-07-15
### Fixed
* Upgrade to Bull 4.15.1 [#57](https://github.com/sitespeedio/onlinetest/pull/57).
* Default to max 50 finished jobs in the queue [#58](https://github.com/sitespeedio/onlinetest/pull/58).
* Upgrade dev dependencies: unicorn [#61](https://github.com/sitespeedio/onlinetest/pull/61), eslint [#60](https://github.com/sitespeedio/onlinetest/pull/60),
* Update joi and execa [#59](https://github.com/sitespeedio/onlinetest/pull/59).
* Make sure all uncaught errors are caught [#64](https://github.com/sitespeedio/onlinetest/pull/64)
### Added
* Version bump to sync tags.

## 0.2.1 - 2024-06-30
### Fixed
* Make sure we await adding things to the report queue [#55](https://github.com/sitespeedio/onlinetest/pull/55).
* Catch errors in all queue [#54](https://github.com/sitespeedio/onlinetest/pull/54).

## 0.2.0 - 2024-06-26
### Added
* Make removeOnComplete and removeOnFail in the queue configurable. If  you run a large installation with many many tests, you may want to increase the number of tests that will continue to live in the queue after the test has completed (removeOnComplete) [#35](https://github.com/sitespeedio/onlinetest/pull/35).

## 0.1.5 - 2024-06-26
### Fixed
* Update to Bull 4.14.0 [#32](https://github.com/sitespeedio/onlinetest/pull/32)
* Only keep 200 of latest completed job in the queue (make this configurable in the future) [#33](https://github.com/sitespeedio/onlinetest/pull/33).

## 0.1.4 - 2024-06-24
### Fixed
* Using common JS script files was broken, fixed in [#30](https://github.com/sitespeedio/onlinetest/pull/30).
* Log test id in start log.

## 0.1.3 - 2024-06-20
### Fixed
* Simplify Docker mapping inside the Docker testrunner [#27](https://github.com/sitespeedio/onlinetest/pull/27). This fixes running script files with the testrunner.
* A better cleanup in the work directory for Docker [#28](https://github.com/sitespeedio/onlinetest/pull/28).


## 0.1.2 - 2024-06-19
### Fixed
* Set --cap-add=NET_ADMIN as default for extraparameters (needed for throttling.
* Fix using an extra configuration file in Docker. Before it added an extra folder (that makes it really hard to use) [#23](https://github.com/sitespeedio/onlinetest/pull/23).

## 0.1.1 - 2024-06-18
### Fixed
* Make sure that API calls aren't passed on within the testrunner [#21](https://github.com/sitespeedio/onlinetest/pull/21).

## 0.1.0 - 2024-06-17
### Added
* Pass on extra parameters to the Docker container using `--docker.extraparameters` [#19](https://github.com/sitespeedio/onlinetest/pull/19). The parameters will be split by space and passed on to Docker between run and the name of the container.

## 0.0.1 - 2024-05-29

Welcome to the first release of the testrunner!

### Added
* Basic functionality.