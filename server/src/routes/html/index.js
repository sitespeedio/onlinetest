import { Router } from 'express';
import { createRequire } from 'node:module';

import { nconf } from '../../config.js';
import { getLogger } from '@sitespeed.io/log';

import { getGuiTestRunners } from '../../testrunners.js';
import { addTest, reRunTest } from '../../util/add-test.js';
import { updateLabel } from '../../database/index.js';
import { getText } from '../../util/text.js';
import { getAllowedDomainList } from '../../util/locations.js';

import { validateURL } from '../../middleware/validateurl.js';
import { validateScripting } from '../../middleware/validatescripting.js';
import { validateParameters } from '../../middleware/validateparameters.js';
import { validateQueue } from '../../middleware/validatequeue.js';
import { getQueueSize } from '../../queuehandler.js';
import {
  checkSignedInUser,
  isSignInExpired,
  getMinAccountAgeDays,
  isGitHubLogin
} from '../../util/user.js';

export const index = Router();
const logger = getLogger('sitespeedio.server');

const require = createRequire(import.meta.url);
const version = require('../../../package.json').version;

// Caddy and nginx send a user who adds a test without a login here. After
// the sign-in, the start page sends the test again (js/signin-resume.js).
index.get('/signin/', function (request, response) {
  const github = isGitHubLogin();
  response.render('signin', {
    title: getText('signin.pagetitle'),
    description: getText('signin.pagetitle'),
    github,
    minDays: github ? getMinAccountAgeDays() : 0,
    expired: request.query.expired === '1',
    nconf,
    getText
  });
});

index.get('/', async function (request, response) {
  try {
    const testDomain = nconf.any('valid:test:domains', 'validTestDomains');
    const testRunners = getGuiTestRunners();
    const queueNamesAndSize = {};
    for (const runner of testRunners) {
      for (const setup of runner.setup) {
        queueNamesAndSize[setup.queue] = await getQueueSize(setup.queue);
      }
    }
    response.render('index', {
      bodyId: 'index',
      title: getText('index.pagetitle'),
      description: getText('index.pagedescription'),
      serverConfig: testRunners,
      getAllowedDomainList,
      testDomains: testDomain,
      nconf,
      getText,
      queueNamesAndSize,
      serverVersion: version
    });
  } catch {
    response.render('500', {
      title: '500: Something is broken? – sitespeed.io',
      description: '500',
      message: 'The queue system is down, check your logs',
      nconf,
      getText
    });
  }
});

index.post(
  '/',
  validateURL,
  (request, response, next) => {
    if (request.inputValidationError) {
      // A link where the user can ask to test the domain, when the server
      // has one. {domain} in it becomes the domain.
      const domainRequestUrl =
        request.domainNotAllowed && nconf.get('html:domainRequestUrl')
          ? String(nconf.get('html:domainRequestUrl'))
              .split('{domain}')
              .join(encodeURIComponent(request.notAllowedDomain))
          : undefined;
      return response.render('error', {
        message: request.inputValidationError,
        showIntro: request.domainNotAllowed,
        domainRequestUrl,
        notAllowedDomain: request.notAllowedDomain,
        nconf,
        getText
      });
    }
    return request.body.id ? next('route') : next();
  },
  validateParameters,
  validateScripting,
  validateQueue,
  async function (request, response) {
    if (request.inputValidationError) {
      return response.render('error', {
        message: request.inputValidationError,
        nconf,
        getText
      });
    }
    const userError = await checkSignedInUser(request);
    // A new sign-in replaces the token that GitHub refused, and the start
    // page sends the test again after it
    if (isSignInExpired(userError)) {
      return response.redirect(303, '/signin/?expired=1');
    }
    if (userError) {
      return response.render('error', {
        message: userError,
        nconf,
        getText
      });
    }
    let url = request.body.url;
    const id = await addTest(request);
    logger.info('New URL %s with id %s', url, id);
    return response.redirect('/result/' + id);
  }
);

index.post('/', async (request, response) => {
  // Add validation that we have an id
  // const { id } = request.body;
  try {
    const userError = await checkSignedInUser(request);
    if (isSignInExpired(userError)) {
      return response.redirect(303, '/signin/?expired=1');
    }
    if (userError) {
      throw new Error(userError);
    }
    const newId = await reRunTest(request);
    return response.redirect(`/result/${newId}`);
  } catch (error) {
    return response.render('error', {
      message: error,
      nconf,
      getText
    });
  }
});

index.post('/update', async (request, response) => {
  if (nconf.get('allowLabelEdit') === false) {
    return response.sendStatus(403);
  }
  const id = request.body.id;
  const label = request.body.label;
  try {
    const updatedRows = await updateLabel(id, label);
    if (updatedRows === 0) {
      return response.render('error', {
        message: getText('error.apitestlocked'),
        nconf,
        getText
      });
    }
    return response.redirect(`/search/`);
  } catch (error) {
    return response.render('error', {
      message: error,
      nconf,
      getText
    });
  }
});
