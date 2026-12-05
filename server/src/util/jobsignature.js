import { createHmac } from 'node:crypto';

import { nconf } from '../config.js';

// A job holds the sitespeed.io configuration, scripts and the Docker image
// to run. The testrunner runs what is in Redis, so a job written straight
// to Redis skips the checks of the server. The signature lets the
// testrunner run only jobs from the server. The secret is never in Redis.
export function signJob(data) {
  const secret = nconf.get('queue:secret');
  if (!secret) {
    return data;
  }
  const signature = createHmac('sha256', String(secret))
    .update(JSON.stringify(data))
    .digest('hex');
  return { ...data, signature };
}
