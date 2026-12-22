import { Router } from 'express';
import { getLogger } from '@sitespeed.io/log';

import { nconf } from '../../../config.js';
import { getText } from '../../../util/text.js';
import { getSearchPage } from '../../../util/search-page.js';
import { reRunTest } from '../../../util/add-test.js';
import { publish, removeWaitingJob } from '../../../queuehandler.js';
import { deleteTest, getTest, updateStatus } from '../../../database/index.js';

const logger = getLogger('sitespeedio.server');

export const tests = Router();

const MESSAGES = {
  cancelled: 'The test is cancelled.',
  finished: 'The test is finished, so it cannot be cancelled.',
  stopping:
    'The testrunner stops the test. An older testrunner does not, and the test runs to the end.',
  deleted:
    'The test is deleted. Its result files stay until the retention removes them.',
  running: 'The test runs. Delete it when it is finished.',
  notfound: 'The test does not exist.'
};

// Go back to the search the admin came from. Only accept a path on this
// page, so the form cannot redirect to another site.
function redirectBack(request, response, done) {
  const back = String(request.body.back || '');
  const url = new URL(
    back.startsWith('/admin/tests') ? back : '/admin/tests/',
    'http://localhost'
  );
  url.searchParams.set('done', done);
  response.redirect(303, url.pathname + url.search);
}

async function renderTests(request, response, message) {
  const page = await getSearchPage(request.query);
  response.set('Cache-Control', 'no-store');
  response.render('admin/tests', {
    adminPage: 'tests',
    nconf,
    getText,
    search: request.query.search || '',
    message: message || MESSAGES[request.query.done],
    ...page
  });
}

tests.get('/', async function (request, response) {
  await renderTests(request, response);
});

tests.post('/cancel', async function (request, response) {
  const id = request.body.id;
  const test = await getTest(id);
  if (test?.status !== 'waiting' && test?.status !== 'active') {
    return redirectBack(request, response, 'finished');
  }
  if (test.status === 'waiting' && (await removeWaitingJob(id)) !== 'running') {
    await updateStatus(id, 'failed', 'Cancelled by an admin');
    logger.info('An admin cancelled test %s', id);
    return redirectBack(request, response, 'cancelled');
  }
  // The test runs, or it started after the check. The testrunner that runs
  // it stops it and sends the result with the reason.
  await publish('server', `cancel ${id}`);
  logger.info('An admin asked to cancel running test %s', id);
  redirectBack(request, response, 'stopping');
});

tests.post('/delete', async function (request, response) {
  const id = request.body.id;
  const test = await getTest(id);
  if (!test) {
    return redirectBack(request, response, 'notfound');
  }
  // A running test would write its result to a row that is gone. A waiting
  // test can start before its job is removed.
  if (
    test.status === 'active' ||
    (test.status === 'waiting' && (await removeWaitingJob(id)) === 'running')
  ) {
    return redirectBack(request, response, 'running');
  }
  await deleteTest(id);
  logger.info('An admin deleted test %s (%s)', id, test.url);
  redirectBack(request, response, 'deleted');
});

tests.post('/rerun', async function (request, response) {
  try {
    const newId = await reRunTest(request);
    response.redirect(303, `/result/${newId}`);
  } catch (error) {
    await renderTests(
      request,
      response,
      `Could not run the test again: ${error.message}`
    );
  }
});
