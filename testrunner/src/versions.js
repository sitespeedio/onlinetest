import { createRequire } from 'node:module';

import { execa } from 'execa';

import { nconf } from './config.js';

const require = createRequire(import.meta.url);
const { version } = require('../package.json');

// The time when the sitespeed.io image was built. A tag like main stays the
// same when the testrunner pulls a new image, the build time changes.
async function getImageCreated(image) {
  try {
    const { stdout } = await execa('docker', [
      'image',
      'inspect',
      '--format',
      '{{.Created}}',
      image
    ]);
    const time = Date.parse(stdout.trim());
    return Number.isNaN(time) ? undefined : time / 1000;
  } catch {
    // The image is not on this machine yet, or there is no Docker
    return;
  }
}

/**
 * The version of this testrunner and of the sitespeed.io image that it runs.
 */
export async function getVersions() {
  const image = nconf.get('docker:container');
  return {
    testrunner: version,
    sitespeedioImage: image,
    sitespeedioImageCreated: image ? await getImageCreated(image) : undefined
  };
}
