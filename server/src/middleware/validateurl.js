// middleware/validateURL.js
import validator from 'validator';
import { getLogger } from '@sitespeed.io/log';

const { isURL } = validator;

import { getText } from '../util/text.js';
import { getValidTestDomains, isAllowedDomain } from '../util/locations.js';

const logger = getLogger('sitespeedio.server');

function checkURL(request, next, checkDomain) {
  const testDomain = getValidTestDomains(request.body.location);

  // From the web or the API
  let url = request.body.url;
  if (!url && request.body._) {
    url = request.body._[0];
  }

  if (url) {
    if (url != 'undefined' && !/^https?:\/\//i.test(url)) {
      url = 'https://' + url;
      // sitespeed.io reads a value without a protocol as a file name
      if (request.body.url) {
        request.body.url = url;
      } else {
        request.body._[0] = url;
      }
    }

    if (url === 'undefined' || !isURL(url)) {
      logger.error('Non valid URL %s', url);
      request.inputValidationError = getText('error.urlnotvalid', url);
      return next();
    }

    if (!checkDomain) {
      return next();
    }

    const urlObject = new URL(url);
    try {
      if (!isAllowedDomain(urlObject.hostname, testDomain)) {
        logger.error(
          'Non valid domain %s matching regex for url %s',
          urlObject.hostname,
          url
        );
        request.inputValidationError = getText(
          'error.domainnotallowed',
          urlObject.hostname
        );
        request.domainNotAllowed = true;
        request.notAllowedDomain = urlObject.hostname;

        return next();
      }
    } catch (error) {
      logger.error('Could not use the regular expression', error);
      request.inputValidationError = getText(
        'error.nonmatchingdomain',
        url,
        testDomain
      );
    }
  }
  next();
}

export const validateURL = (request, response, next) =>
  checkURL(request, next, true);

// The API key already gives full control of the test configuration, so the
// domain check adds no protection for the API.
export const validateURLForAPI = (request, response, next) =>
  // A script test has the file name of the script in place of a URL
  request.body.api?.scripting ? next() : checkURL(request, next, false);
