import { getLogger } from '@sitespeed.io/log';

import {
  testRunnersConnected,
  testsSubmittedTotal,
  testsCompletedTotal,
  testsFailedTotal,
  machineMetrics,
  testrunnerInfo,
  testrunnerImageCreated
} from './metrics.js';

const logger = getLogger('sitespeedio.server');

const testRunners = {};

// A testrunner that hasn't published a heartbeat in this many ms is
// considered dead. The testrunner side currently heartbeats every 30s, so
// 120s of silence is "missed four in a row" — enough to be confident it's
// gone and not just having a bad Redis blip.
const STALE_AFTER_MS = 120_000;

function queueNamesForConfig(config) {
  return new Set(
    (config.setup || [])
      .map(s => s.queue)
      .filter(name => typeof name === 'string' && name.length > 0)
  );
}

// Merge an incoming registration into the known runners. The append
// behavior exists for the legitimate case of multiple testrunner
// processes sharing a hostname — each sends its own setup, and we
// keep them all. We also need to handle the *same* process restarting
// (same hostname, same setup re-sent): without dedupe, every restart
// concatenates a fresh copy and the admin page shows the runner's
// capabilities repeated until the 120 s stale-prune catches up.
//
// Two setup entries can share a queue name (the testrunner derives
// queue from location + deviceId only, so e.g. "Desktop Browsers" and
// "Emulated Mobile" on the same location both land on queue
// "<location>"). So dedupe has to key on the full setup identity, not
// just `queue` — otherwise multiple types collapse into the last one
// and the admin / index dropdowns lose options.
function setupIdentity(s) {
  return [
    s.queue || '',
    s.type || '',
    (s.browsers || []).join(','),
    s.deviceId || '',
    s.useDocker ? '1' : '0'
  ].join('|');
}

function mergeByHostname(target, source) {
  const now = Date.now();
  if (Object.hasOwn(target, source.hostname)) {
    const bySetup = new Map();
    const knownSetups = target[source.hostname].setup;
    for (const s of knownSetups) {
      bySetup.set(setupIdentity(s), s);
    }
    for (const s of source.setup) {
      bySetup.set(setupIdentity(s), s);
    }
    target[source.hostname].setup = bySetup.values().toArray();
    target[source.hostname].lastSeenAt = now;
  } else {
    target[source.hostname] = { ...source, firstSeenAt: now, lastSeenAt: now };
  }
}

function removeByHostname(hostnameToRemove) {
  const runner = testRunners[hostnameToRemove];
  if (runner) {
    for (const gauge of Object.values(machineMetrics)) {
      gauge.remove({ location: runner.name, hostname: hostnameToRemove });
    }
    if (runner.infoLabels) testrunnerInfo.remove(runner.infoLabels);
    testrunnerImageCreated.remove({
      location: runner.name,
      hostname: hostnameToRemove
    });
  }
  delete testRunners[hostnameToRemove];
}

// Keep a location at 0 when its last testrunner goes away, so that the
// metric shows it and an alert can fire on 0.
const knownLocations = new Set();

function updateTestRunnerMetrics() {
  testRunnersConnected.reset();
  for (const runner of Object.values(testRunners)) {
    knownLocations.add(runner.name);
  }
  for (const location of knownLocations) {
    testRunnersConnected.set({ location }, 0);
  }
  for (const runner of Object.values(testRunners)) {
    testRunnersConnected.inc({ location: runner.name });
  }
}

function queueSignature(config, queue) {
  const setups = (config.setup || [])
    .filter(s => s.queue === queue)
    .map(s => setupIdentity(s))
    .toSorted();
  return [Boolean(config.apiOnly), ...setups].join(';');
}

// More testrunners can share a location to run more tests at the same
// time. Bull hands each job to one of them, so they must have the same
// setup. A phone is connected to one machine only, so a device queue on
// two hostnames is always an error.
function warnOnQueueCollision(incoming) {
  const incomingQueues = queueNamesForConfig(incoming);
  if (incomingQueues.size === 0) return;
  for (const existing of Object.values(testRunners)) {
    if (existing.hostname === incoming.hostname) continue;
    const existingQueues = queueNamesForConfig(existing);
    for (const queue of incomingQueues) {
      if (!existingQueues.has(queue)) continue;
      const hasDevice = (incoming.setup || []).some(
        s => s.queue === queue && s.deviceId
      );
      if (hasDevice) {
        logger.error(
          'Testrunner queue collision: %s and %s both claim queue %s. ' +
            'Change LOCATION_NAME (or deviceId) on one of them.',
          existing.hostname,
          incoming.hostname,
          queue
        );
      } else if (
        queueSignature(existing, queue) !== queueSignature(incoming, queue)
      ) {
        logger.warn(
          'Testrunners %s and %s share queue %s but have a different setup. ' +
            'Give them the same setup (including LOCATION_API_ONLY) or a different LOCATION_NAME.',
          existing.hostname,
          incoming.hostname,
          queue
        );
      }
    }
  }
}

// Prometheus only sees an increase from the second value of a counter, so
// the first test after a start would not count. Start the test counters at 0
// for each test that the testrunner can run.
function startTestCounters(config) {
  const setups = config.setup || [];
  for (const setup of setups) {
    const browsers = setup.browsers || [];
    for (const browser of browsers) {
      const labels = { test_type: setup.type, browser, location: config.name };
      testsSubmittedTotal.inc(labels, 0);
      testsCompletedTotal.inc(labels, 0);
      testsFailedTotal.inc(labels, 0);
    }
  }
}

export function addTestRunner(config) {
  warnOnQueueCollision(config);
  mergeByHostname(testRunners, config);
  updateTestRunnerMetrics();
  startTestCounters(config);
}

export function removeTestRunner(config) {
  removeByHostname(config.hostname);
  updateTestRunnerMetrics();
}

// Heartbeat handler: a known runner says "still here". Returns whether the
// hostname was known, so the caller can re-register an unknown runner from
// the heartbeat's serverConfig (heartbeat before the start message lands,
// after a server-side prune, or a start broadcast lost across a restart).
// The machine numbers that a testrunner sends with its heartbeat. An older
// testrunner does not send them.
export function setMachineMetrics(hostname, machine) {
  const runner = testRunners[hostname];
  if (!runner || !machine) return;
  const labels = { location: runner.name, hostname };
  for (const [key, gauge] of Object.entries(machineMetrics)) {
    if (Number.isFinite(machine[key])) {
      gauge.set(labels, machine[key]);
    }
  }
}

// The versions that a testrunner sends with its heartbeat. An older
// testrunner does not send them.
export function setVersionMetrics(hostname, versions) {
  const runner = testRunners[hostname];
  if (!runner || !versions) return;
  runner.versions = versions;
  const infoLabels = {
    location: runner.name,
    hostname,
    version: versions.testrunner ?? '',
    sitespeedio_image: versions.sitespeedioImage ?? ''
  };
  // A new version or image gives new labels, so remove the old ones
  if (runner.infoLabels) testrunnerInfo.remove(runner.infoLabels);
  testrunnerInfo.set(infoLabels, 1);
  runner.infoLabels = infoLabels;
  if (Number.isFinite(versions.sitespeedioImageCreated)) {
    testrunnerImageCreated.set(
      { location: runner.name, hostname },
      versions.sitespeedioImageCreated
    );
  }
}

export function touchTestRunner(hostname) {
  const runner = testRunners[hostname];
  if (runner) {
    runner.lastSeenAt = Date.now();
    return true;
  }
  return false;
}

export function pruneStaleTestRunners(now = Date.now()) {
  for (const [hostname, runner] of Object.entries(testRunners)) {
    if (now - (runner.lastSeenAt ?? 0) <= STALE_AFTER_MS) {
      continue;
    }

    logger.warn(
      'Pruning stale testrunner %s (no heartbeat for %ds)',
      hostname,
      Math.round((now - runner.lastSeenAt) / 1000)
    );
    removeByHostname(hostname);
  }
  updateTestRunnerMetrics();
}

export function getTestRunners() {
  return Object.values(testRunners);
}

// A location with apiOnly takes tests only from the API, for example
// monitoring tests that send metrics to Graphite. The web GUI shows each
// location one time, also when more testrunners share it.
export function getGuiTestRunners() {
  const byLocation = new Map();
  for (const runner of getTestRunners()) {
    if (runner.apiOnly) continue;
    const location = byLocation.get(runner.name);
    if (location) {
      const known = new Set(location.setup.map(s => setupIdentity(s)));
      location.setup.push(
        ...runner.setup.filter(s => !known.has(setupIdentity(s)))
      );
    } else {
      byLocation.set(runner.name, { ...runner, setup: [...runner.setup] });
    }
  }
  return byLocation.values().toArray();
}

export function isApiOnlyLocation(location) {
  return getTestRunners().some(
    runner => runner.name === location && runner.apiOnly
  );
}

export function getTestRunnersConfiguration(name) {
  return Object.values(testRunners).find(
    testRunner => testRunner.name === name
  );
}
