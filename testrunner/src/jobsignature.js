import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

import { nconf } from './config.js';

export function hasQueueSecret() {
  return Boolean(nconf.get('queue:secret'));
}

// The server signs the job with the same secret (server/src/util/
// jobsignature.js). A job written straight to Redis has no valid
// signature, so it does not run.
export function isValidJob(data) {
  const { signature, ...job } = data ?? {};
  if (typeof signature !== 'string') {
    return false;
  }
  const expected = createHmac('sha256', String(nconf.get('queue:secret')))
    .update(JSON.stringify(job))
    .digest('hex');
  return (
    signature.length === expected.length &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
}

export function onlySignedJobs(runJob) {
  if (!hasQueueSecret()) {
    return runJob;
  }
  return async job => {
    if (!isValidJob(job.data)) {
      throw new Error(
        `Job ${job.id} has no valid signature. Check that the server and the testrunner have the same QUEUE_SECRET.`
      );
    }
    return runJob(job);
  };
}
