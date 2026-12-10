import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';
import nconf from 'nconf';
import { load as loadYaml } from 'js-yaml';

import { getBaseFilePath } from './utility.js';

// Load .env first from cwd (so running `node app.js` from the
// testrunner dir keeps working), then from the project root so the
// per-package scripts (`npm start --prefix testrunner`) pick up the
// single root .env that the .env.example.local docs describe. dotenv
// calls are additive and never overwrite already-set vars, so this is
// order-safe. In Docker the root path doesn't resolve to a real file
// — env vars come from docker-compose's env_file directive — and the
// call no-ops.
dotenv.config({ quiet: true });
dotenv.config({
  quiet: true,
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env')
});

const DEFAULT_CONFIG = getBaseFilePath('./config/testrunner.yaml');

const KEYS_TO_EXCLUDE = ['type', '_', '$0', 'config'];

const ENV_LIST = [
  'redis_host',
  'redis_port',
  'redis_password',
  'queue_secret',
  'minio_password',
  'docker_extraparameters',
  'docker_baselinedir',
  'docker_container',
  'location_name',
  'location_hostname',
  'location_connectivity',
  'location_apiOnly',
  'test_timeout',
  'sitespeed.io_s3_endpoint',
  'sitespeed.io_s3_bucketname',
  'sitespeed.io_s3_key',
  'sitespeed.io_s3_secret',
  'sitespeed.io_s3_region',
  'sitespeed.io_s3_options_forcePathStyle',
  'sitespeed.io_s3_removeLocalResult',
  'sitespeed.io_resultBaseURL',
  'sitespeedioConfigFile',
  'sitespeedioApiConfigFile'
];

function readConfigFile(configFilePath) {
  const fileExtension = path.extname(configFilePath).toLowerCase();
  const fileContent = fs.readFileSync(configFilePath, 'utf8');

  if (fileExtension === '.json') {
    return JSON.parse(fileContent);
  }

  if (fileExtension === '.yaml' || fileExtension === '.yml') {
    return loadYaml(fileContent);
  }

  throw new Error(
    'Unsupported configuration file type. Only JSON and YAML are supported.'
  );
}

function initConfig() {
  nconf.argv();

  nconf.env({
    parseValues: true,
    separator: '_',
    whitelist: ENV_LIST,
    lowerCase: true,
    transform: function (object) {
      // S3 have some special naming
      switch (object.key) {
        case 'sitespeed.io_s3_options_forcepathstyle': {
          object.key = 'sitespeed.io_s3_options_forcePathStyle';
          break;
        }
        case 'sitespeed.io_resultbaseurl': {
          object.key = 'sitespeed.io_resultBaseURL';
          break;
        }
        case 'location_apionly': {
          object.key = 'location_apiOnly';
          break;
        }
        case 'sitespeedioconfigfile': {
          object.key = 'sitespeedioConfigFile';
          break;
        }
        case 'sitespeedioapiconfigfile': {
          object.key = 'sitespeedioApiConfigFile';
          break;
        }
        case 'sitespeed.io_s3_removelocalresult': {
          object.key = 'sitespeed.io_s3_removeLocalResult';
          break;
        }
        // Make sure the Minio password is passed on to sitespeed.io
        case 'minio_password': {
          object.key = 'sitespeed.io_s3_secret';
          break;
        }
      }
      return object;
    }
  });

  const configFile = nconf.get('config') || DEFAULT_CONFIG;
  const resolvedPath = path.resolve(process.cwd(), configFile);

  try {
    const configFromFile = readConfigFile(resolvedPath);
    nconf.defaults(configFromFile);
  } catch (error) {
    console.error('Error reading configuration file:', error);
    // eslint-disable-next-line unicorn/no-process-exit
    process.exit(1);
  }
}

function getFilteredConfig() {
  const config = nconf.get();
  const filteredConfig = { ...config };

  for (const key of KEYS_TO_EXCLUDE) {
    delete filteredConfig[key];
  }

  return filteredConfig;
}

// Initialize immediately on import (same behavior as your current CLI file)
initConfig();

// In minutes. 0 turns the limit off. The default also applies to a
// configuration file that does not set it.
function getTestTimeout() {
  return nconf.get('test:timeout') ?? 60;
}

// Tests from the API can use a different file, for example one with the
// Graphite settings, so that tests from the web GUI do not send data there.
function getSitespeedioConfigFile(job) {
  return (
    (job.data.fromAPI && nconf.get('sitespeedioApiConfigFile')) ||
    nconf.get('sitespeedioConfigFile') ||
    undefined
  );
}

// An empty S3 endpoint turns off the upload to S3, for example when the
// sitespeed.io configuration file uploads the result with scp.
function getSitespeedioDefaults() {
  const config = { ...nconf.get('sitespeed.io') };
  if (config.s3 && !config.s3.endpoint) {
    delete config.s3;
  }
  return config;
}

export {
  getFilteredConfig,
  getTestTimeout,
  getSitespeedioConfigFile,
  getSitespeedioDefaults
};
export { default as nconf } from 'nconf';
