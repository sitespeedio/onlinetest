import get from 'lodash.get';
import path from 'node:path';
import nconf from 'nconf';
import { readFile } from 'node:fs/promises';

import { safeMerge } from './safemerge.js';

import {
  uniqueNamesGenerator,
  starWars,
  animals,
  names
} from 'unique-names-generator';
import { getLogger } from '@sitespeed.io/log';

import { saveTest, getTest } from '../database/index.js';
import {
  getExistingQueue,
  setIdAndQueue,
  getDeviceQueue
} from '../queuehandler.js';
import { setConfigById } from '../configs.js';

import { updateStatus } from '../database/index.js';
import { testsSubmittedTotal } from '../metrics.js';
import { getText } from './text.js';
import { isScriptingAllowed } from './scripting.js';
import { isCommandLineAllowed } from './commandline.js';
import { isQueueFullForGui } from './queuelimit.js';
import {
  isApiOnlyLocation,
  getTestRunnersConfiguration
} from '../testrunners.js';
import { signJob } from './jobsignature.js';
import { getSignedInUser } from './user.js';

const logger = getLogger('sitespeedio.server');

// The connectivity profiles that a replay can use, the same as in the
// testrunner. native adds no latency.
const REPLAY_PROFILES = new Set(['native', 'wifi', 'cable', '4g', '3g']);

// A replay needs a testrunner that runs tests in Docker, or an Android phone
function canReplay(location, testType) {
  const setups = getTestRunnersConfiguration(location)?.setup ?? [];
  return (
    testType === 'android' ||
    setups.some(setup => setup.type === testType && setup.useDocker === true)
  );
}

// A replay from the Replay tab, when the server shows the tab
function getReplay(body) {
  if (
    nconf.get('html:useWebPageReplay') !== true ||
    !body.webpagereplay ||
    !canReplay(body.location, body.testType)
  ) {
    return;
  }
  return {
    // The connectivity from the Settings tab
    profile: REPLAY_PROFILES.has(body.connectivity) ? body.connectivity : '4g'
  };
}

async function getDefaultSitespeedConfiguration() {
  if (nconf.get('defaultSitespeedioConfigFile')) {
    const result = await readFile(
      path.resolve(nconf.get('defaultSitespeedioConfigFile'))
    );
    logger.info('Using configiguration from defaultSitespeedioConfigFile');
    return JSON.parse(result.toString());
  }
  return nconf.get('sitespeed.io') || {};
}

const uniqueNamesConfig = {
  dictionaries: [starWars, animals, names]
};

function getQueueName(location, deviceId) {
  return getDeviceQueue(deviceId, location);
}

export async function reRunTest(request) {
  let { id, label, url } = request.body;

  /*
  if (url) {
    url = url.startsWith('http') ? url : undefined;
  }
    */
  const oldTest = await getTest(id);
  // A re-run would reuse the configuration of an API test, without the
  // limits of the web GUI.
  if (oldTest?.from_api) {
    throw new Error(getText('error.apitestlocked'));
  }
  if (isApiOnlyLocation(oldTest?.location)) {
    throw new Error(getText('error.nonexistingqueue'));
  }
  // A rerun comes from the web GUI
  if (oldTest?.scripting && !isScriptingAllowed(false)) {
    throw new Error(getText('error.scriptingdisabled'));
  }

  const deviceId =
    get(oldTest, 'configuration.browsertime.chrome.android.deviceSerial') ||
    get(oldTest, 'configuration.browsertime.firefox.android.deviceSerial');

  const queueName = getQueueName(oldTest.location, deviceId);
  if (queueName && (await isQueueFullForGui(queueName, oldTest.location))) {
    throw new Error(getText('error.queuefull'));
  }
  const extras = isCommandLineAllowed() ? oldTest.cli_params : undefined;

  const removeOnComplete = nconf.get('queue:removeOnComplete') || 50;
  const removeOnFail = nconf.get('queue:removeOnFail') || 100;
  const attempts = nconf.get('queue:attempts') || 2;

  if (queueName) {
    const testRunnerQueue = getExistingQueue(queueName);
    try {
      const jobId = await saveTest(
        oldTest.browser_name,
        url || oldTest.url,
        oldTest.location,
        oldTest.test_type,
        oldTest.scripting_name,
        oldTest.scripting,
        label || oldTest.label,
        oldTest.slug,
        // oldTest.configuration.browsertime,
        oldTest.configuration,
        extras,
        false,
        getSignedInUser(request)
      );

      logger.info(`Adding test with id ${jobId} in queue ${queueName} (rerun)`);

      await testRunnerQueue.add(
        signJob({
          url: url || oldTest.url,
          config: oldTest.configuration,
          extras,
          scripting: oldTest.scripting,
          scriptingName: oldTest.scripting_name,
          label: label || oldTest.label
        }),
        {
          jobId,
          removeOnComplete,
          removeOnFail,
          priority: 10,
          attempts
        }
      );

      setConfigById(
        jobId,
        url || oldTest.url,
        oldTest.scripting_name,
        oldTest.configuration,
        queueName
      );
      setIdAndQueue(jobId, testRunnerQueue);
      testsSubmittedTotal.inc({
        test_type: oldTest.test_type,
        browser: oldTest.browser_name,
        location: oldTest.location
      });
      return jobId;
    } catch (error) {
      throw new Error('Could not connect to queue' + error, { cause: error });
    }
  }
  throw new Error('Non existing queue ' + queueName);
}

export async function addTest(request) {
  let {
    url,
    location,
    browser,
    testType,
    scripting,
    scriptingName,
    label,
    priority = 10,
    extras,
    deviceId,
    iterations,
    axe,
    sustainable,
    crux,
    cruxKey,
    consent,
    eu,
    lighthouse: useLighthouse
  } = request.body;

  if (!isCommandLineAllowed()) {
    extras = undefined;
  }

  const defaultConfig = await getDefaultSitespeedConfiguration();

  // The number of objects to keep in the queue before removal
  const removeOnComplete = nconf.get('queue:removeOnComplete') || 50;
  const removeOnFail = nconf.get('queue:removeOnFail') || 100;
  const attempts = nconf.get('queue:attempts') || 2;
  const userConfig = {
    browsertime: {
      browser,
      connectivity: { profile: request.body.connectivity, engine: 'throttle' },
      iterations
    },
    multi: !!scripting,
    axe: axe ? { enable: true } : undefined,
    sustainable: sustainable ? { enable: true } : undefined,
    crux: crux ? { key: cruxKey || undefined, enable: true } : undefined,
    lighthouse: useLighthouse ? { enable: true } : undefined,
    webpagereplay: getReplay(request.body),
    android: testType === 'android',
    eu: eu ? true : undefined
  };

  if (testType === 'emulatedMobile') {
    userConfig.mobile = true;
  }

  // Browsertime loads the page, accepts or rejects the cookie banner, and
  // then tests the page with the consent
  if (
    nconf.get('html:useConsent') !== false &&
    (consent === 'accept' || consent === 'reject')
  ) {
    userConfig.browsertime.consent = consent;
  }

  // A replay uses its own connectivity, also in the search
  if (userConfig.webpagereplay) {
    userConfig.browsertime.connectivity.profile =
      userConfig.webpagereplay.profile;
  }

  let config = {};
  safeMerge(config, defaultConfig, userConfig);

  if (deviceId) {
    if (browser === 'chrome') {
      config.browsertime.chrome = {
        android: {
          deviceSerial: deviceId
        }
      };
    } else if (browser === 'firefox') {
      config.browsertime.firefox = {
        android: {
          deviceSerial: deviceId
        }
      };
    }
  }

  if (scripting && !scriptingName) {
    scriptingName = uniqueNamesGenerator(uniqueNamesConfig);
  }

  if (scriptingName) {
    scriptingName = scriptingName.trim().replaceAll(' ', '_');
  }

  const slug = get(config, 'slug', '');

  const queueName = getQueueName(location, deviceId);

  if (queueName) {
    const testRunnerQueue = getExistingQueue(queueName);
    const jobId = await saveTest(
      browser,
      url,
      location,
      testType,
      scriptingName,
      scripting,
      label,
      slug,
      config,
      extras,
      false,
      getSignedInUser(request)
    );

    logger.info(`Adding test with id ${jobId} in queue ${queueName}`);

    try {
      await testRunnerQueue.add(
        signJob({
          url: url,
          config,
          extras,
          scripting,
          scriptingName,
          label
        }),
        {
          jobId,
          removeOnComplete,
          removeOnFail,
          priority,
          attempts
        }
      );
    } catch (error) {
      logger.error(
        `Setting status to failed for ${jobId} because queue is down`,
        error
      );
      await updateStatus(jobId, 'failed', error.message);
      throw new Error('Could not connect to queue', { cause: error });
    }

    setConfigById(jobId, url, scriptingName, config, queueName);
    setIdAndQueue(jobId, testRunnerQueue);
    testsSubmittedTotal.inc({
      test_type: testType,
      browser,
      location
    });
    return jobId;
  }
  throw new Error('Non existing queue');
}

export async function addTestFromAPI(
  userConfig,
  location,
  url,
  scripting,
  scriptingName,
  label,
  testType,
  priority,
  dockerContainer
) {
  // The number of objects to keep in the queue before removal
  const removeOnComplete = nconf.get('queue:removeOnComplete') || 50;
  const removeOnFail = nconf.get('queue:removeOnFail') || 100;
  const attempts = nconf.get('queue:attempts') || 2;

  const deviceId =
    get(userConfig, 'browsertime.firefox.android.deviceSerial') ||
    get(userConfig, 'browsertime.chrome.android.deviceSerial');

  const defaultConfig = await getDefaultSitespeedConfiguration();
  let config = {};
  safeMerge(config, defaultConfig, userConfig);

  const slug = get(config, 'slug', '');
  let queue = getQueueName(location, deviceId);
  const browser = get(config, 'browsertime.browser', 'chrome');
  const testRunnerQueue = getExistingQueue(queue);
  const jobId = await saveTest(
    browser,
    url,
    location,
    testType,
    scriptingName,
    scripting,
    label,
    slug,
    config,
    undefined,
    true
  );

  logger.info(`Adding test with id ${jobId} in queue ${queue} using the API`);

  if (scripting && !scriptingName) {
    scriptingName = uniqueNamesGenerator(uniqueNamesConfig);
  }

  if (scriptingName) {
    scriptingName = scriptingName.trim().replaceAll(' ', '_');
  }

  const jobConfig = {
    jobId,
    removeOnComplete,
    removeOnFail,
    priority: priority || 10,
    attempts
  };

  try {
    await testRunnerQueue.add(
      signJob({
        url,
        config,
        scripting,
        scriptingName,
        label,
        dockerContainer,
        fromAPI: true
      }),
      jobConfig
    );
  } catch (error) {
    logger.error(
      `Setting status to failed for ${jobId} because queue is down`,
      error
    );
    await updateStatus(jobId, 'failed', error.message);
    throw new Error('Could not connect to queue', { cause: error });
  }

  setConfigById(jobId, url, scriptingName, config, queue);
  setIdAndQueue(jobId, testRunnerQueue);
  testsSubmittedTotal.inc({
    test_type: testType,
    browser,
    location
  });
  return jobId;
}
