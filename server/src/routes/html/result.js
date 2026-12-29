import { nconf } from '../../config.js';
import { getLogger } from '@sitespeed.io/log';

import { Router } from 'express';
import { getConfigByTestId } from '../../configs.js';
import { getQueueById } from '../../queuehandler.js';
import { getText } from '../../util/text.js';
import { safeResultUrl } from '../../util/resulturl.js';
import { getLocationSettings, getSupporterText } from '../../util/locations.js';
import { tips } from '../../util/tips.js';

import { getTest } from '../../database/index.js';

export const result = Router();
const logger = getLogger('sitespeedio.server');

// The host is shorter than the URL and tells two tabs apart.
function getTitle(url, scriptingName) {
  const name = URL.canParse(url) ? new URL(url).host : scriptingName;
  return `${name} – sitespeed.io`;
}

result.get('/:id', async function (request, response) {
  const id = request.params.id;
  const workQueue = getQueueById(id);
  if (workQueue) {
    const job = await workQueue.getJob(id);
    if (job) {
      // When sitespeed.io fails, Bull still marks the job completed. The
      // testrunner returns the real status.
      const status = job.returnvalue?.status || (await job.getState());
      if (status === 'completed' || status === 'failed') {
        const pageSummaryUrl = safeResultUrl(job.returnvalue?.pageSummaryUrl);
        if (pageSummaryUrl) {
          return response.redirect(pageSummaryUrl);
        }
        if (status === 'failed') {
          const { logs } = await workQueue.getJobLogs(id);
          return response.render('error', {
            status: status,
            id: id,
            logs: logs,
            nconf,
            message: getText('error.testfailed'),
            getText
          });
        }
        logger.error(
          'Missing resultBaseURL setup for sitespeeed.io or no result file JSON created'
        );
        logger.error('Job status:' + status);
        return response.render('error', {
          id: id,
          nconf,
          message: getText('error.missingresultbaseurl'),
          getText
        });
      }
      const testConfig = getConfigByTestId(id);
      const count = await workQueue.count();
      let placeInQueue = 1;
      if (count > 1) {
        const jobs = await workQueue.getWaiting(0, 500);
        for (let job of jobs) {
          if (job.opts.jobId === id) {
            break;
          }
          placeInQueue++;
        }
      }

      // Bull keeps a job in the 'active' set until its periodic
      // stalled-jobs check moves it back to 'wait' — up to
      // ~stalledInterval (default 30 s) after the worker dies.
      // During that window getState() still says 'active' even
      // though no live worker is touching it, and running.pug would
      // happily render "Streaming logs · running" over stale log
      // lines from the dead worker. Cheap inline fix: peek at the
      // job's lock key in Redis. No lock owner means the worker
      // has died and Bull hasn't caught up yet — render the
      // stalled message instead.
      let stalled = false;
      if (status === 'active') {
        try {
          const lockOwner = await workQueue.client.get(job.lockKey());
          if (!lockOwner) {
            stalled = true;
          }
        } catch (error) {
          logger.error('Lock probe failed for %s: %s', id, error.message);
        }
      }

      let message;
      if (stalled) {
        message = getText('index.stalledretrying');
      } else if (count > 1) {
        message = getText('index.inqueue', count, placeInQueue);
      } else {
        message = getText('index.waitingtorunnext');
      }

      response.header('Cache-Control', 'no-cache, no-store, must-revalidate');
      response.header('Pragma', 'no-cache');
      response.header('Expires', 0);
      // The test in the database has the location, for its supporter
      const test = await getTest(id);
      const supporter = getLocationSettings(test?.location).supporter;
      return response.render('running', {
        supporter,
        supporterText: getSupporterText(supporter, id),
        title: getTitle(testConfig.url, testConfig.scriptingName),
        status: stalled ? 'stalled' : status,
        message,
        id: id,
        url: testConfig.url,
        testName: testConfig.url || testConfig.scriptingName,
        tips,
        nconf,
        getText
      });
    }
    return response.render('error', {
      id: id,
      nconf,
      message: getText('error.validation.nomatchingtestwithid', id),
      getText
    });
  }
  const testResult = await getTest(id);
  if (!testResult) {
    return response.render('error', {
      id: id,
      nconf,
      message: getText('error.validation.nomatchingtestwithid', id),
      getText
    });
  }
  if (testResult.status === 'completed' || testResult.status === 'failed') {
    const resultUrl = safeResultUrl(testResult.result_url);
    if (resultUrl) {
      return response.redirect(resultUrl);
    }
    if (testResult.status === 'failed') {
      return response.render('error', {
        status: testResult,
        id: id,
        logs: [],
        nconf,
        message: getText('error.testfailed'),
        getText
      });
    }
    logger.error(
      'Missing resultBaseURL setup for sitespeeed.io or no result JSON created'
    );
    return response.render('error', {
      id: id,
      nconf,
      message: getText('error.missingresultbaseurl'),
      getText
    });
  }
  response.header('Cache-Control', 'no-cache, no-store, must-revalidate');
  response.header('Pragma', 'no-cache');
  response.header('Expires', 0);
  const supporter = getLocationSettings(testResult.location).supporter;
  return response.render('running', {
    supporter,
    supporterText: getSupporterText(supporter, id),
    title: getTitle(testResult.url, testResult.scripting_name),
    status: testResult.status,
    message: '',
    id: id,
    url: testResult.url,
    testName: testResult.url || testResult.scripting_name,
    tips,
    nconf,
    getText
  });
});
