import { writeFile, readFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

import { execa } from 'execa';
import { getLogger } from '@sitespeed.io/log';
import {
  nconf,
  getTestTimeout,
  getSitespeedioConfigFile,
  getSitespeedioDefaults
} from '../config.js';
import get from 'lodash.get';

import { queueHandler } from '../queue/queuehandler.js';
import { getBaseFilePath, removeFlags, safeMerge } from '../utility.js';
import {
  addRunningTest,
  removeRunningTest,
  isCancelled,
  CANCELLED_REASON
} from '../cancel.js';
const { join } = path;
const __dirname = fileURLToPath(new URL('.', import.meta.url));

/**
 * Main function to handle job execution. This testrunner will use
 * the globally installed sitespeed.io by default.
 * It uses the sandboxed process/job in bull
 * https://github.com/OptimalBits/bull/
 *
 */
export default async function runJob(job) {
  const logger = getLogger(`sitespeedio.testrunner.${job.id}`);
  let workingDirectory;

  // The number of objects to keep in the queue before removal
  const removeOnComplete = nconf.get('queue:removeOnComplete') || 200;
  const removeOnFail = nconf.get('queue:removeOnFail') || 200;

  // Make sure we catch everything that can go wrong
  try {
    logger.info('Start job');
    workingDirectory = await createWorkingDirectory(job);
    const configFilePath = await setupConfigurationFile(workingDirectory, job);
    const testResult = await runTest(
      job,
      workingDirectory,
      configFilePath,
      logger
    );
    logger.info('Finished job with exitCode %s', testResult.exitCode);
    const resultQueue = await queueHandler.getQueue('result');

    // The timestamp from Browsertime is more exact
    const runTime =
      testResult.result.browsertime?.length > 0
        ? testResult.result.browsertime[0].info.timestamp
        : testResult.result.timestamp;
    await resultQueue.add(
      {
        result: testResult.result,
        id: job.id,
        status: testResult.exitCode === 0 ? 'completed' : 'failed',
        runTime,
        failedReason: testResult.failedReason
      },
      {
        removeOnComplete,
        removeOnFail
      }
    );

    return {
      resultUrl: testResult.result.resultUrl,
      pageSummaryUrl:
        testResult.exitCode === 0
          ? testResult.result.pageSummaryUrl
          : testResult.result.resultUrl,
      status: testResult.exitCode === 0 ? 'completed' : 'failed'
    };
  } catch (error) {
    logger.error('Job execution failed: %s', error.message);
    job.log('Job failed:' + error.message);
    throw error;
  } finally {
    if (workingDirectory) {
      await cleanupWorkingDirectory(workingDirectory, logger);
    }
  }
}

async function createWorkingDirectory(job) {
  const baseWorkingDirectory = nconf.get('workingDirectory') || os.tmpdir();

  const directory = `${baseWorkingDirectory}/${job.queue.name}/${job.id}`;
  await mkdir(directory, { recursive: true });
  return directory;
}

async function setupConfigurationFile(workingDirectory, job) {
  const configFileName = `${job.queue.name}-${job.id}-config.json`;
  const sitespeedConfig = prepareSitespeedConfig(job);
  await writeFile(
    join(workingDirectory, configFileName),
    JSON.stringify(sitespeedConfig)
  );
  return configFileName;
}

function prepareSitespeedConfig(job) {
  let jobConfig = job.data.config;
  if (jobConfig.lighthouse && jobConfig.lighthouse.enable) {
    jobConfig.plugins = {
      ...jobConfig.plugins,
      // TODO this should be configurable
      add: '@sitespeed.io/plugin-lighthouse'
    };
  }

  const sitespeedioConfigFile = getSitespeedioConfigFile(job);
  jobConfig.extends =
    sitespeedioConfigFile === undefined
      ? getBaseFilePath('./config/sitespeedDefault.json')
      : path.resolve(sitespeedioConfigFile);

  const testrunnerConfig = getSitespeedioDefaults();
  const config = safeMerge({}, testrunnerConfig, jobConfig);
  return config;
}

async function runTest(job, workingDirectory, configFileName, logger) {
  const parameters = await setupParameters(
    job,
    workingDirectory,
    configFileName
  );

  let binary = nconf.get('executable');
  let environment = {};
  if (
    (job.data.extras && job.data.extras.includes('--webpagereplay')) ||
    job.data.config.webpagereplay
  ) {
    binary = path.resolve(__dirname, '../../wpr/replay.sh');

    if (
      (job.data.extras && job.data.extras.includes('--android')) ||
      job.data.config.android
    ) {
      environment = {
        env: {
          ANDROID: true
        }
      };
    }

    const deviceId =
      get(job.data.config, 'browsertime.firefox.android.deviceSerial') ||
      get(job.data.config, 'browsertime.chrome.android.deviceSerial');

    if (deviceId) {
      environment.env.DEVICE_SERIAL = deviceId;
    }
  }

  let exitCode = 0;
  let failedReason;
  try {
    const process = execa(binary, parameters, {
      ...environment,
      timeout: getTestTimeout() * 60 * 1000
    });
    addRunningTest(job.id, () => process.kill());
    process.stdout.on('data', chunk => {
      logger.debug(chunk.toString());
      job.log(chunk.toString());
    });
    process.stderr.on('data', chunk => {
      logger.debug(chunk.toString());
      job.log(chunk.toString());
    });
    await process;
  } catch (error) {
    // if sitespeed.io exits with 0 zero, execa will throw an error
    logger.error(`Could not run sitespeed.io. Exit code: ${error.exitCode}`);
    logger.error(`Stdout: ${error.stdout}`);
    logger.error(`Stderr: ${error.stderr}`);
    exitCode = error.exitCode;
    failedReason = isCancelled(job.id)
      ? CANCELLED_REASON
      : buildFailedReason(error);
  }
  removeRunningTest(job.id);
  try {
    const result = await readFile(
      join(workingDirectory, `${job.queue.name}-${job.id}-result.json`)
    );
    return { result: JSON.parse(result.toString()), exitCode, failedReason };
  } catch {
    return { result: {}, exitCode, failedReason };
  }
}

// Build a short, single-line explanation of why the test runner
// exited non-zero, suitable for the failed_reason DB column. Prefer
// the last non-empty line of stderr (execa buffers stderr by default
// even when piped) but always include the exit code as a fallback —
// some failures produce no stderr output at all (kills, OOM, etc.).
function buildFailedReason(error) {
  if (error.timedOut) {
    return `Test stopped after the time limit of ${getTestTimeout()} minutes`;
  }
  const tail = (error.stderr || '')
    .split('\n')
    .map(line => line.trim())
    .findLast(Boolean);
  let reason = `Test runner exited with code ${error.exitCode}`;
  if (tail) reason += `: ${tail}`;
  if (reason.length > 500) reason = reason.slice(0, 497) + '...';
  return reason;
}

async function setupParameters(job, workingDirectory, configFileName) {
  let parameters = [
    '--config',
    join(workingDirectory, configFileName),
    '--storeResult',
    join(workingDirectory, `${job.queue.name}-${job.id}-result.json`),
    '--disableAPI',
    true
  ];
  const a = await handleScriptingAndUrl(job, workingDirectory);
  parameters.push(...a);

  if (job.data?.extras) {
    const extrasArray = job.data.extras.split(' ');
    const filteredExtras = removeFlags(extrasArray);
    parameters.push(...filteredExtras);
  }

  return parameters;
}

async function handleScriptingAndUrl(job, workingDirectory) {
  if (job.data.scripting) {
    return [await handleScriptingFile(job, workingDirectory)];
  }
  if (job.data.url) {
    return [job.data.url];
  }
  return [];
}

async function handleScriptingFile(job, workingDirectory) {
  const scriptExtension = job.data.scripting.includes('module.exports')
    ? '.cjs'
    : '.mjs';
  // The API sends the file name of the script, for example login.js. Remove
  // its extension, because the content sets the module type.
  const name =
    path.basename(job.data.scriptingName || job.id).replace(/\.[cm]?js$/, '') ||
    job.id;
  const filename = join(workingDirectory, name + scriptExtension);
  await writeFile(filename, job.data.scripting);
  return filename;
}

async function cleanupWorkingDirectory(directory, logger) {
  try {
    await rm(directory, { recursive: true });
  } catch (error) {
    logger.error('Failed to clean up working directory: %s', error);
  }
}
