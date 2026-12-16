import validator from 'validator';
import { getLogger } from '@sitespeed.io/log';

const { isURL } = validator;
const logger = getLogger('sitespeedio.server');

import { getText } from '../util/text.js';
import { getValidTestDomains, isAllowedDomain } from '../util/locations.js';

export const validateScripting = (request, response, next) => {
  const testDomain = getValidTestDomains(request.body.location);
  try {
    // Throws early for a regular expression that is not valid
    isAllowedDomain('example.invalid', testDomain);
  } catch (error) {
    logger.error('Could not use regular expression', error);
    request.inputValidationError = getText(
      'error.nonmatchingdomain',
      '',
      testDomain
    );
    return next();
  }

  if (request.body.scripting) {
    try {
      const matches = request.body.scripting
        .matchAll(
          /commands\.(?:measure\.start|navigate)\(\s*(['"])(https?:\/\/[^\s'"]+)\1/g
        )
        .toArray();
      const urls = matches.map(match => match[2]);
      for (let url of urls) {
        if (isURL(url)) {
          const urlObject = new URL(url);
          if (!isAllowedDomain(urlObject.hostname, testDomain)) {
            logger.error(
              'Non valid domain %s matching regex for url %s',
              urlObject.hostname,
              url
            );
            request.inputValidationError = getText(
              'error.nonmatchingdomain',
              url,
              testDomain
            );
            return next();
          }
        } else {
          logger.error('Non valid URL %s', url);
          request.inputValidationError = getText('error.urlnotvalid') + url;
          return next();
        }
      }
    } catch (error) {
      logger.error('Could not parse script', error);
      request.inputValidationError = getText('error.parsingscript');
      return next();
    }
  }
  next();
};
