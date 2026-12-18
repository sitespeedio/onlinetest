import { Router } from 'express';
import { getLogger } from '@sitespeed.io/log';

import { createRequire } from 'node:module';

import get from 'lodash.get';

import { getConfigByTestId, setConfigById } from '../../configs.js';
import {
  getQueueById,
  getDeviceQueue,
  getExistingQueue,
  setIdAndQueue
} from '../../queuehandler.js';
import {
  getTest,
  getTestHar,
  getTestBrowsertime
} from '../../database/index.js';

import {
  validateKey,
  validateKeyForReads
} from '../../middleware/validatekey.js';
import { validateURLForAPI } from '../../middleware/validateurl.js';
import { validateParameters } from '../../middleware/validateparameters.js';

import { addTestFromAPI } from '../../util/add-test.js';
import { getTestRunners } from '../../testrunners.js';
import { getText } from '../../util/text.js';
import { safeResultUrl } from '../../util/resulturl.js';
import { validateQueue } from '../../middleware/validatequeue.js';
const logger = getLogger('sitespeedio.server.api');

const require = createRequire(import.meta.url);
const version = require('../../../package.json').version;

/**
 * Routes for the API. sitespeed.io CLI can call the API to add your own test.
 */

export const api = Router();

api.get('/', function (request, response) {
  response.json({
    message: `The sitespeed.io online API version: ${version} `
  });
});

/**
 * Get all different test runners
 */
api.get('/testRunners', async function (request, response) {
  response.json(getTestRunners());
});

/**
 * Get the HAR file for a test.
 */
api.get(
  '/har/:testId',
  validateKeyForReads,
  async function (request, response) {
    const id = request.params.testId;
    const har = await getTestHar(id);
    return har
      ? response.json(har.har)
      : response.status(404).json({
          id: id,
          message: 'There are no HAR for test id ' + id
        });
  }
);

/**
 * Get the browsertime result JSON for a completed test.
 */
api.get(
  '/result/:testId',
  validateKeyForReads,
  async function (request, response) {
    const id = request.params.testId;
    const row = await getTestBrowsertime(id);
    return row
      ? response.json(row.browsertime_result)
      : response.status(404).json({
          id: id,
          message: 'There is no result for test id ' + id
        });
  }
);

/**
 * Get the status of a test
 */
api.get('/status/:testId', async function (request, response) {
  const id = request.params.testId;
  let workQueue = getQueueById(id);
  if (!workQueue) {
    // Cache miss: recover the queue from the DB row so we can still
    // stream logs from Bull instead of returning an empty stub.
    const testResult = await getTest(id);
    if (!testResult) {
      return response.status(400).json({
        id: id,
        message: getText('error.validation.nomatchingtestwithid', id)
      });
    }
    const deviceId =
      get(
        testResult,
        'configuration.browsertime.chrome.android.deviceSerial'
      ) ||
      get(testResult, 'configuration.browsertime.firefox.android.deviceSerial');
    const queueName = getDeviceQueue(deviceId, testResult.location);
    const derivedQueue = queueName ? getExistingQueue(queueName) : undefined;
    if (derivedQueue) {
      setIdAndQueue(id, derivedQueue);
      setConfigById(
        id,
        testResult.url,
        testResult.scripting_name,
        testResult.configuration,
        queueName
      );
      workQueue = derivedQueue;
    } else {
      return response.json({
        status: testResult.status,
        logs: [],
        url: testResult.url,
        scriptingName: testResult.scripting_name,
        message: '',
        result:
          testResult.status === 'completed'
            ? safeResultUrl(testResult.result_url)
            : ''
      });
    }
  }
  const job = await workQueue.getJob(id);

  if (!job) {
    const testResult = await getTest(id);
    return testResult
      ? response.json({
          status: testResult.status,
          logs: [],
          url: testResult.url,
          scriptingName: testResult.scripting_name,
          message: '',
          result:
            testResult.status === 'completed'
              ? safeResultUrl(testResult.result_url)
              : ''
        })
      : response.status(400).json({
          id: id,
          message: getText('error.validation.nomatchingtestwithid', id)
        });
  }
  // When sitespeed.io fails, Bull still marks the job completed. The
  // testrunner returns the real status.
  const status = job.returnvalue?.status || (await job.getState());
  const testConfig = getConfigByTestId(id);

  const { logs } = await workQueue.getJobLogs(id);

  logger.debug(`Status of job ${id} is ${status}`);
  let message = '';
  let resultUrl;
  let placeInQueue;
  switch (status) {
    case 'waiting': {
      const count = await workQueue.count();
      placeInQueue = 1;
      if (count > 1) {
        const jobs = await workQueue.getWaiting(0, 100);
        for (let job of jobs) {
          if (job.opts.jobId === id) {
            break;
          }
          placeInQueue++;
        }
      }
      message =
        count > 1
          ? getText('index.inqueue', count, placeInQueue)
          : getText('index.waitingtorunnext');

      break;
    }
    case 'completed': {
      logger.info('Job %s completed for %s', id, testConfig.url);

      message = 'Job completed.';
      resultUrl = safeResultUrl(job.returnvalue?.pageSummaryUrl);
      break;
    }
    case 'active': {
      message = `Test ${id} is running.`;

      break;
    }
    case 'failed': {
      message = `Test ${id} failed.`;
      // A failed test can have a result, for example when a budget fails
      resultUrl = safeResultUrl(job.returnvalue?.pageSummaryUrl);
      break;
    }
    // No default
  }
  response.header('Cache-Control', 'no-cache, no-store, must-revalidate');
  response.header('Pragma', 'no-cache');
  response.header('Expires', 0);

  // Make sure we have the status updated in the database
  response.json({
    status: status,
    logs: logs,
    url: testConfig.url,
    scriptingName: testConfig.scriptingName,
    message: message,
    placeInQueue,
    // Time in the queue, or time since the test started
    elapsed: Date.now() - (job.processedOn || job.timestamp),
    // A test waits after it started when its testrunner stopped during the
    // test. Then the time since the first start is not the time in the queue.
    rerun: status === 'waiting' && Boolean(job.processedOn),
    replay: Boolean(
      job.data.config?.webpagereplay ||
      job.data.extras?.includes('--webpagereplay')
    ),
    result: resultUrl || ''
  });
});

/**
 * Add a new test
 */
api.post(
  '/add',
  validateKey,
  validateParameters,
  validateURLForAPI,
  validateQueue,
  async function (request, response) {
    if (request.inputValidationError) {
      return response
        .status(400)
        .json({ message: request.inputValidationError });
    }

    try {
      const userConfig = request.body;
      let scripting = userConfig.api.scripting;
      // The database needs a URL, and a script test from the web GUI has ''
      let url = scripting ? '' : userConfig._[0];
      let testType = userConfig.api.testType;
      let scriptingName = userConfig.api.scriptingName;
      let label = userConfig.api.label;
      let priority = userConfig.api.priority;
      let container = userConfig.api.dockerContainer;

      const location = userConfig.api.location;

      // We have the API info we need so we can remove it to make sure sitespeed.io
      // do not end up in an loop that keeps on calling itself
      delete userConfig.api;

      const id = await addTestFromAPI(
        userConfig,
        location,
        url,
        scripting,
        scriptingName,
        label,
        testType,
        priority,
        container
      );
      logger.info('API key %s added test %s', request.apiKeyName, id);
      response.json({ id });
    } catch (error) {
      // make sure we catch everything and return some kind of error message
      return response.status(500).json({ message: error.message });
    }
  }
);
