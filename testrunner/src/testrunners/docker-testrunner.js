import { writeFile, readFile, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

import { execa } from 'execa';
import { getLogger } from '@sitespeed.io/log';
import {
  nconf,
  getTestTimeout,
  getSitespeedioConfigFile,
  getSitespeedioDefaults
} from '../config.js';

import { queueHandler } from '../queue/queuehandler.js';
import { removeFlags, safeMerge } from '../utility.js';
import {
  addRunningTest,
  removeRunningTest,
  isCancelled,
  CANCELLED_REASON
} from '../cancel.js';
const { join } = path;

const parseDockerExtraParameters = parameters => {
  return parameters
    ? parameters.split(' ').map(parameter => parameter.trim())
    : [];
};

export default async function runJob(job) {
  const logger = getLogger(`sitespeedio.dockertestrunner.${job.id}`);
  const dockerLogger = getLogger(
    `sitespeedio.dockertestrunner.process.${job.id}`
  );
  // The number of objects to keep in the queue before removal
  const removeOnComplete = nconf.get('queue:removeOnComplete') || 200;
  const removeOnFail = nconf.get('queue:removeOnFail') || 200;

  try {
    logger.info(`Start with job ${job.id}`);
    const baseWorkingDirectory = os.tmpdir();
    const dockerContainer =
      job.data.dockerContainer || nconf.get('docker:container');

    const dockerExtraParameters = parseDockerExtraParameters(
      nconf.get('docker:extraparameters')
    );

    const workingDirectory = join(baseWorkingDirectory, job.queue.name, job.id);
    await mkdir(workingDirectory, { recursive: true });
    const configFileName = `${job.queue.name}-${job.id}-config.json`;
    const resultFileName = `${job.queue.name}-${job.id}-result.json`;

    // Modify config for use with default settings
    const sitespeedioConfigFile = getSitespeedioConfigFile(job);
    if (sitespeedioConfigFile !== undefined) {
      job.data.config.extends = sitespeedioConfigFile;
    }

    const testrunnerConfig = getSitespeedioDefaults();
    const config = safeMerge({}, testrunnerConfig, job.data.config);

    // If we use baseline setup the directory by default
    if (
      (job.data.extras && job.data.extras.includes('--compare.')) ||
      config.compare
    ) {
      // This is inside the container and we always use /baseline
      if (job.data.config.compare) {
        config.compare.baselinePath = '/baseline';
      } else {
        config.compare = {
          baselinePath: '/baseline'
        };
      }
    }

    await writeFile(
      join(workingDirectory, configFileName),
      JSON.stringify(config)
    );

    const parameters = setupDockerParameters(
      dockerContainer,
      dockerExtraParameters,
      workingDirectory,
      configFileName,
      resultFileName,
      ((job.data.extras && job.data.extras.includes('--webpagereplay')) ||
        job.data.config.webpagereplay) &&
        getReplayProfile(job.data.config),
      (job.data.extras && job.data.extras.includes('--compare.')) ||
        job.data.config.compare
    );

    // A name, so that the container can be stopped after a timeout
    const containerName = `sitespeedio-${job.queue.name}-${job.id}`.replaceAll(
      /[^\w.-]/g,
      '-'
    );
    parameters.splice(1, 0, '--name', containerName);

    if (job.data.scripting) {
      const scriptingFileName = await handleScriptingFile(
        job,
        workingDirectory
      );
      parameters.push(scriptingFileName);
    } else if (job.data.url) {
      parameters.push(job.data.url);
    }

    // Handle extra parameters from the GUI
    if (job.data?.extras) {
      const extrasArray = job.data.extras.split(' ');
      const filteredExtras = removeFlags(extrasArray);
      parameters.push(...filteredExtras);
    }

    job.log('Starting test in Docker container ' + dockerContainer);
    const testResult = await runDocker(
      job,
      parameters,
      containerName,
      workingDirectory,
      resultFileName,
      logger,
      dockerLogger
    );
    logger.info(
      `Finished with job ${job.id} with exit code ${testResult.exitCode}`
    );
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
    logger.error(
      'Failed to execute job %s: error: %s %s',
      job.id,
      error.message,
      job.data.url
    );
    job.log('Job failed:' + error.message);
    throw error;
  }
}

async function handleScriptingFile(job, workingDirectory) {
  const scriptExtension = job.data.scripting.includes('module.exports')
    ? '.cjs'
    : '.mjs';
  // `scriptingName + ext` is always truthy (even "undefined.mjs") so the
  // `|| job.id + ext` branch never fired — scripted runs without a name
  // were written as `undefined.mjs`. Resolve the basename first.
  // The API sends the file name of the script, for example login.js. Remove
  // its extension, because the content sets the module type.
  const name =
    path.basename(job.data.scriptingName || job.id).replace(/\.[cm]?js$/, '') ||
    job.id;
  const basename = name + scriptExtension;
  const filename = join(workingDirectory, basename);

  await writeFile(filename, job.data.scripting);
  return join('/sitespeed.io', basename);
}

// The same values as the connectivity profiles in browsertime. On Linux the
// sitespeed.io container can also limit the download on localhost.
const REPLAY_PROFILES = {
  native: { rtt: 0 },
  wifi: { rtt: 1, down: 240_000 },
  cable: { rtt: 14, down: 5000 },
  '4g': { rtt: 85, down: 9000 },
  '3g': { rtt: 150, down: 1600 }
};

// The profile from the Replay tab, else the connectivity of the test (the
// API or --webpagereplay). The sitespeed.io API client does not change
// --browsertime.connectivity.latency and .downstreamKbps to rtt and down.
function getReplayProfile(config) {
  const connectivity = config.browsertime?.connectivity ?? {};
  const profile = config.webpagereplay?.profile ?? connectivity.profile;
  if (Object.hasOwn(REPLAY_PROFILES, profile)) {
    return REPLAY_PROFILES[profile];
  }
  const rtt = connectivity.rtt ?? connectivity.latency;
  return profile === 'custom' && rtt !== undefined
    ? { rtt, down: connectivity.down ?? connectivity.downstreamKbps }
    : { rtt: 100 };
}

function setupDockerParameters(
  dockerContainer,
  dockerExtraParameters,
  workingDirectory,
  configFileName,
  resultFileName,
  usingWebPageReplay,
  usingBaseline
) {
  const baseParameters = [
    'run',
    '--rm',
    '--volume',
    `${workingDirectory}:/sitespeed.io`,
    ...dockerExtraParameters,
    dockerContainer,
    '--config',
    join('/sitespeed.io', configFileName),
    '--storeResult',
    join('/sitespeed.io', resultFileName),
    '--disableAPI',
    true
  ];

  //
  if (usingWebPageReplay) {
    const { rtt, down } = usingWebPageReplay;
    const replayEnvironment = ['-e', 'REPLAY=true', '-e', `LATENCY=${rtt}`];
    if (down) replayEnvironment.push('-e', `DOWNLOAD=${down}`);
    baseParameters.splice(1, 0, ...replayEnvironment);
  }

  if (usingBaseline) {
    const baselineDirectory = nconf.get('docker:baselinedir');
    if (!baselineDirectory) {
      throw new Error(
        'Tests with compare need a baseline directory. Set docker.baselinedir (DOCKER_BASELINEDIR) on the testrunner.'
      );
    }
    baseParameters.splice(1, 0, '-v', `${baselineDirectory}:/baseline`);
  }

  return baseParameters;
}

async function runDocker(
  job,
  parameters,
  containerName,
  workingDirectory,
  resultFileName,
  logger,
  dockerLogger
) {
  let exitCode = 0;
  let failedReason;
  // When the testrunner restarts during a test, the test runs again with the
  // same container name, and the first container can still run. Docker then
  // does not start the test.
  await execa('docker', ['rm', '--force', containerName]).catch(() => {});
  addRunningTest(job.id, () =>
    execa('docker', ['kill', containerName]).catch(() => {})
  );
  try {
    const process = execa('docker', parameters, {
      timeout: getTestTimeout() * 60 * 1000
    });

    process.stdout.on('data', chunk => {
      dockerLogger.info(chunk.toString());
      job.log(chunk.toString());
    });

    process.stderr.on('data', chunk => {
      dockerLogger.info(chunk.toString());
      job.log(chunk.toString());
    });

    await process;
  } catch (error) {
    logger.error('Could not run Docker:' + error);
    if (error.timedOut) {
      // Killing the docker client does not always stop the container
      await execa('docker', ['kill', containerName]).catch(() => {});
    }
    exitCode = error.exitCode;
    failedReason = isCancelled(job.id)
      ? CANCELLED_REASON
      : buildFailedReason(error);
  }
  removeRunningTest(job.id);

  try {
    const result = await readFile(join(workingDirectory, resultFileName));
    return { result: JSON.parse(result.toString()), exitCode, failedReason };
  } catch {
    return { result: {}, exitCode, failedReason };
  } finally {
    await cleanupWorkingDirectory(workingDirectory, logger);
  }
}

// Same shape as the non-docker runner: exit code (always present)
// plus the last non-empty line of stderr when available. The wrapped
// process is sitespeed.io running inside the container, so its stderr
// surfaces here; if docker itself fails (image pull, daemon issues)
// the same path captures docker's stderr instead.
function buildFailedReason(error) {
  if (error.timedOut) {
    return `Test stopped after the time limit of ${getTestTimeout()} minutes`;
  }
  const tail = (error.stderr || '')
    .split('\n')
    .map(line => line.trim())
    // Docker writes the error and then a line about docker run --help
    .findLast(line => line && !line.includes('docker run --help'));
  let reason = `Test runner exited with code ${error.exitCode}`;
  if (tail) reason += `: ${tail}`;
  if (reason.length > 500) reason = reason.slice(0, 497) + '...';
  return reason;
}

async function cleanupWorkingDirectory(directory, logger) {
  try {
    await rm(directory, { recursive: true });
  } catch (error) {
    logger.error('Failed to clean up working directory: %s', error);
  }
}
