import { getDeviceQueue, getExistingQueue } from '../queuehandler.js';
import get from 'lodash.get';
import { getLogger } from '@sitespeed.io/log';
const logger = getLogger('sitespeedio.server');

import { getText } from '../util/text.js';
import { isQueueFullForGui } from '../util/queuelimit.js';
import { isApiOnlyLocation } from '../testrunners.js';

function getQueueName(location, deviceId) {
  return getDeviceQueue(deviceId, location);
}

export const validateQueue = async (request, response, next) => {
  const location = request.body.location || request.body.api?.location;

  if (location) {
    const deviceId =
      request.body.deviceId ||
      get(request.body, 'browsertime.firefox.android.deviceSerial') ||
      get(request.body, 'browsertime.chrome.android.deviceSerial');

    const queueName = getQueueName(location, deviceId);

    const testRunnerQueue = getExistingQueue(queueName);

    if (
      !testRunnerQueue ||
      (request.baseUrl !== '/api' && isApiOnlyLocation(location))
    ) {
      logger.info(
        'Access to a non existing queue %s for location %s deviceId %s',
        queueName,
        location,
        deviceId
      );
      request.inputValidationError = getText('error.nonexistingqueue');
      return next();
    }
    if (
      request.baseUrl !== '/api' &&
      (await isQueueFullForGui(queueName, location))
    ) {
      request.inputValidationError = getText('error.queuefull');
      return next();
    }
    next();
  } else {
    request.inputValidationError = getText('error.missinglocation');

    return next();
  }
};
