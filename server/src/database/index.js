import { getLogger } from '@sitespeed.io/log';

import DatabaseHelper from './databasehelper.js';

const logger = getLogger('sitespeedio.database');

const LIMITED_COLUMS =
  "id, location, test_type, run_date, added_date, connectivity, browser_name, url, result_url, status, scripting_name, label, slug, from_api, owner, (COALESCE(configuration->>'webpagereplay', 'false') <> 'false' OR COALESCE(cli_params, '') LIKE '%--webpagereplay%') AS replay, configuration->'webpagereplay'->>'profile' AS replay_profile";

function logError(message, error) {
  if (error instanceof AggregateError) {
    for (const [index, theError] of error.errors.entries()) {
      logger.error(`${message} ${index + 1}: ${theError.message}`);
    }
  } else {
    logger.error(`${message}: ${error.message}`);
  }
}
/**
 * Save a test to the database.
 * @returns
 */
export async function saveTest(
  browser,
  url,
  location,
  test_type,
  scriptingName,
  scripting,
  label,
  slug,
  configuration,
  cliParameters,
  fromAPI = false,
  owner
) {
  const insert =
    'INSERT INTO sitespeed_io_test_runs(added_date, browser_name, location, url, test_type, scripting_name, scripting, label, slug, configuration, cli_params, from_api, connectivity, owner) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id';
  const values = [
    new Date(),
    browser,
    location,
    url,
    test_type,
    scriptingName,
    scripting,
    label,
    slug,
    configuration,
    cliParameters,
    fromAPI,
    configuration?.browsertime?.connectivity?.profile,
    owner
  ];

  try {
    const result = await DatabaseHelper.getInstance().query(
      insert,
      values,
      'saveTest'
    );
    return result.rows[0].id;
  } catch (error) {
    logError('Could not save the test', error);
    throw error;
  }
}

// Each query can get another connection from the pool, so two updates of
// the same test can finish in the wrong order. A test that fails at once
// then stays active. Write the updates of a test one after the other.
const statusUpdates = new Map();

/**
 * Update the status of the test. When the new status is terminal
 * (completed/failed) we also stamp finished_date so we can measure
 * end-to-end duration; for failed transitions we capture the reason
 * (Bull failedReason, caught error, etc.) so /admin can surface it
 * without having to round-trip through Bull's retained-failures list.
 */
export function updateStatus(id, status, reason) {
  const update = (statusUpdates.get(id) ?? Promise.resolve()).then(() =>
    writeStatus(id, status, reason)
  );
  statusUpdates.set(id, update);
  update.finally(() => {
    if (statusUpdates.get(id) === update) statusUpdates.delete(id);
  });
  return update;
}

async function writeStatus(id, status, reason) {
  logger.info('Update %s with %s', id, status);
  let update;
  let values;
  if (status === 'failed') {
    update =
      'UPDATE sitespeed_io_test_runs SET status = $1, finished_date = NOW(), failed_reason = $2 WHERE id = $3';
    values = [status, reason || undefined, id];
  } else if (status === 'completed') {
    update =
      'UPDATE sitespeed_io_test_runs SET status = $1, finished_date = NOW() WHERE id = $2';
    values = [status, id];
  } else {
    update = 'UPDATE sitespeed_io_test_runs SET status = $1 WHERE id = $2';
    values = [status, id];
  }
  try {
    await DatabaseHelper.getInstance().query(update, values, 'updateStatus');
  } catch (error) {
    logError('Could not update test status by id', error);
  }
}

/**
 * IDs of tests stuck at status='active' for longer than the given
 * grace window. Used by the periodic reconcile pass to find rows that
 * a dead testrunner left behind — a healthy worker updates the row
 * within seconds, so anything still 'active' minutes later is a
 * candidate to re-check against Bull's actual state.
 */
export async function getStaleActiveTestIds(graceMinutes) {
  const select = `SELECT id FROM sitespeed_io_test_runs
                   WHERE status = 'active'
                     AND added_date < NOW() - ($1 || ' minutes')::interval`;
  try {
    const result = await DatabaseHelper.getInstance().query(
      select,
      [String(graceMinutes)],
      'getStaleActiveTestIds'
    );
    return result.rows.map(row => row.id);
  } catch (error) {
    logError('Could not list stale active tests', error);
    return [];
  }
}

/**
 * Get the latests tests.
 */
export async function getLatestTests(limit, page, owner) {
  const onlyOwner = owner !== undefined;
  const select =
    'SELECT ' +
    LIMITED_COLUMS +
    ' FROM sitespeed_io_test_runs' +
    (onlyOwner ? ' WHERE (owner = $3 OR from_api)' : '') +
    ' ORDER BY added_date DESC LIMIT $1 OFFSET $2';
  const count =
    'SELECT count(*) FROM sitespeed_io_test_runs' +
    (onlyOwner ? ' WHERE (owner = $1 OR from_api)' : '');
  const offset = (page - 1) * limit;
  const values = onlyOwner ? [limit, offset, owner] : [limit, offset];
  try {
    const result = await DatabaseHelper.getInstance().query(
      select,
      values,
      'getLatestTests'
    );
    const numberOfHits = await DatabaseHelper.getInstance().query(
      count,
      onlyOwner ? [owner] : undefined,
      'getLatestTests count'
    );
    return { result: result.rows, count: numberOfHits.rows[0].count };
  } catch (error) {
    logError('Could not get the latest tests', error);
  }
}

/**
 * Update the label of a test.
 */
// Tests from the API keep their label, so that the web GUI cannot change
// the labels of your own scheduled tests.
export async function updateLabel(id, label) {
  const update =
    'UPDATE sitespeed_io_test_runs SET label = $1 WHERE id = $2 AND from_api IS NOT TRUE';

  const values = [label, id];
  try {
    const result = await DatabaseHelper.getInstance().query(
      update,
      values,
      'updateLabel'
    );
    return result.rowCount;
  } catch (error) {
    logError('Could not update label for id', error);
  }
}

/**
 * Update a test. failedReason is the testrunner-supplied explanation
 * (exit code + tail of stderr) when status='failed'; for 'completed'
 * runs it is undefined and the column stays NULL.
 */
export async function updateTest(
  id,
  status,
  runTime,
  resultURL,
  browsertimeJSON,
  har,
  failedReason
) {
  // finished_date = NOW() captures the wall-clock time the result
  // landed in the DB; pair with added_date / run_date to measure queue
  // wait and run duration.
  const update =
    'UPDATE sitespeed_io_test_runs SET status = $1, run_date = $2, result_url = $3, browsertime_result = $4,  har = $5, finished_date = NOW(), failed_reason = $6 WHERE id = $7';

  const values = [
    status,
    runTime,
    resultURL,
    JSON.stringify(browsertimeJSON),
    JSON.stringify(har),
    failedReason || undefined,
    id
  ];
  try {
    const result = await DatabaseHelper.getInstance().query(
      update,
      values,
      'updateTest'
    );
    return result.rows[0];
  } catch (error) {
    logError('Could not update test by id', error);
  }
}

/**
 * Get a test by id.
 */
export async function getTest(id) {
  const insert = 'SELECT * FROM sitespeed_io_test_runs WHERE id = $1';
  const values = [id];
  try {
    const result = await DatabaseHelper.getInstance().query(
      insert,
      values,
      'getTest'
    );
    return result.rows[0];
  } catch (error) {
    logError('Could not get test by id', error);
  }
}

/**
 * Delete a test. The result files stay in the result storage until the
 * retention removes them.
 */
export async function deleteTest(id) {
  const query = 'DELETE FROM sitespeed_io_test_runs WHERE id = $1';
  try {
    await DatabaseHelper.getInstance().query(query, [id], 'deleteTest');
  } catch (error) {
    logError('Could not delete test by id', error);
  }
}

/**
 * Get the browsertime result for a test id.
 */
export async function getTestBrowsertime(id) {
  const query =
    'SELECT browsertime_result FROM sitespeed_io_test_runs WHERE id = $1';
  const values = [id];
  try {
    const result = await DatabaseHelper.getInstance().query(
      query,
      values,
      'getTestBrowsertime'
    );
    return result.rows[0];
  } catch (error) {
    logError('Could not get the browsertime result by id', error);
  }
}

/**
 * Get a HAR file by a test id.
 */
export async function getTestHar(id) {
  const getHar = 'SELECT har FROM sitespeed_io_test_runs WHERE id = $1';
  const values = [id];
  try {
    const result = await DatabaseHelper.getInstance().query(
      getHar,
      values,
      'getTestHar'
    );
    return result.rows[0];
  } catch (error) {
    logError('Could not get the HAR by id', error);
  }
}

/**
 * Most-recent failed test runs within the last 24 h, ordered newest-first.
 * Bounded to the same 24 h window as the health pill so the table and the
 * pill always agree on what counts as "recent" — unlike Bull's retained-
 * failures list, which accumulates indefinitely and never decays.
 */
export async function getRecentFailures(limit) {
  const select =
    "SELECT id, location, url, scripting_name, label, failed_reason, finished_date FROM sitespeed_io_test_runs WHERE status = 'failed' AND finished_date >= NOW() - INTERVAL '24 hours' ORDER BY finished_date DESC LIMIT $1";
  try {
    const result = await DatabaseHelper.getInstance().query(
      select,
      [limit],
      'getRecentFailures'
    );
    return result.rows;
  } catch (error) {
    logError('Could not get recent failures', error);
    return [];
  }
}

// Cheap one-shot DB ping for the admin health banner. Unlike
// testConnection() (which retries with a 5s delay and is meant for
// startup), this returns false fast on any failure so it won't stall
// the admin page when Postgres is down.
export async function isDatabaseHealthy() {
  try {
    const databaseHelper = DatabaseHelper.getInstance();
    await databaseHelper.query('SELECT 1', undefined, 'isDatabaseHealthy');
    return true;
  } catch {
    return false;
  }
}

// The URLs and scripts with the most tests per location since the given
// interval, for the usage page in admin.
export async function getMostTested(interval, limit) {
  try {
    const result = await DatabaseHelper.getInstance().query(
      `SELECT * FROM (
         SELECT location, url, scripting_name,
                COUNT(*)::int AS tests,
                (COUNT(*) FILTER (WHERE status = 'failed'))::int AS failed,
                MAX(added_date) AS last_added,
                ROW_NUMBER() OVER (PARTITION BY location
                  ORDER BY COUNT(*) DESC, MAX(added_date) DESC) AS rank
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - $1::interval
          GROUP BY location, url, scripting_name
       ) AS ranked
       WHERE rank <= $2
       ORDER BY location, rank`,
      [interval, limit],
      'getMostTested'
    );
    return result.rows;
  } catch (error) {
    logError('Could not get the most tested URLs', error);
    return [];
  }
}

// Admin-page statistics: status breakdowns over 24 h and 7 d plus
// hourly buckets for the activity chart. Cached for STATS_CACHE_TTL_MS
// so the 15-second admin auto-refresh doesn't punish Postgres — the
// numbers don't move fast enough to warrant a fresh query every tick.
const STATS_CACHE_TTL_MS = 60_000;
let statsCache;
let statsCachedAt = 0;

function emptyStatusTally() {
  return { total: 0, completed: 0, failed: 0, active: 0, queued: 0, other: 0 };
}

const HOUR_MS = 3_600_000;

function emptyStats() {
  const buckets = [];
  const startHour = new Date();
  startHour.setMinutes(0, 0, 0);
  for (let index = 23; index >= 0; index--) {
    const t = new Date(startHour.getTime() - index * HOUR_MS);
    buckets.push({
      label: String(t.getHours()).padStart(2, '0'),
      completed: 0,
      failed: 0,
      other: 0,
      total: 0
    });
  }
  return {
    lastHour: emptyStatusTally(),
    last24h: emptyStatusTally(),
    last7d: emptyStatusTally(),
    last30d: emptyStatusTally(),
    hourly: buckets,
    hourlyByLocation: {},
    byLocation: {}
  };
}

function tallyStatusRows(rows) {
  const tally = emptyStatusTally();
  for (const row of rows) {
    const n = Number(row.count) || 0;
    tally.total += n;
    switch (row.status) {
      case 'completed': {
        tally.completed = n;
        break;
      }
      case 'failed': {
        tally.failed = n;
        break;
      }
      case 'active': {
        tally.active = n;
        break;
      }
      case 'queued': {
        tally.queued = n;
        break;
      }
      default: {
        tally.other += n;
      }
    }
  }
  return tally;
}

// Per-location 24 h sparklines: one 24-element array of total counts
// (all statuses summed) keyed by `location`. Drives the inline trend
// preview on each queue row in /admin. We aggregate across status here
// because the sparkline is a "is this queue alive?" indicator — a
// 60×16 SVG isn't the place to read off completed vs. failed split.
function buildHourlyByLocation(rows) {
  const byLocHour = {};
  for (const row of rows) {
    const loc = row.location;
    if (!loc) continue;
    const t = row.hour instanceof Date ? row.hour : new Date(row.hour);
    const key = t.toISOString();
    byLocHour[loc] ??= {};
    byLocHour[loc][key] = (byLocHour[loc][key] || 0) + (Number(row.count) || 0);
  }
  const startHour = new Date();
  startHour.setMinutes(0, 0, 0);
  const result = {};
  for (const [loc, hours] of Object.entries(byLocHour)) {
    const buckets = [];
    for (let index = 23; index >= 0; index--) {
      const t = new Date(startHour.getTime() - index * HOUR_MS);
      buckets.push(hours[t.toISOString()] || 0);
    }
    result[loc] = buckets;
  }
  return result;
}

function buildHourlyBuckets(rows) {
  const byHour = {};
  for (const row of rows) {
    const t = row.hour instanceof Date ? row.hour : new Date(row.hour);
    const key = t.toISOString();
    byHour[key] ??= { completed: 0, failed: 0, other: 0 };
    const n = Number(row.count) || 0;
    switch (row.status) {
      case 'completed': {
        byHour[key].completed += n;
        break;
      }
      case 'failed': {
        byHour[key].failed += n;
        break;
      }
      default: {
        byHour[key].other += n;
      }
    }
  }
  const buckets = [];
  const startHour = new Date();
  startHour.setMinutes(0, 0, 0);
  for (let index = 23; index >= 0; index--) {
    const t = new Date(startHour.getTime() - index * HOUR_MS);
    const key = t.toISOString();
    const entry = byHour[key] || { completed: 0, failed: 0, other: 0 };
    buckets.push({
      label: String(t.getHours()).padStart(2, '0'),
      completed: entry.completed,
      failed: entry.failed,
      other: entry.other,
      total: entry.completed + entry.failed + entry.other
    });
  }
  return buckets;
}

export async function getStatistics() {
  const now = Date.now();
  if (statsCache && now - statsCachedAt < STATS_CACHE_TTL_MS) {
    return statsCache;
  }
  try {
    const databaseHelper = DatabaseHelper.getInstance();
    const [
      lastHourResult,
      last24hResult,
      last7dResult,
      last30dResult,
      hourlyResult,
      locationResult
    ] = await Promise.all([
      databaseHelper.query(
        `SELECT status, COUNT(*)::int AS count
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - INTERVAL '1 hour'
          GROUP BY status`,
        undefined,
        'getStatistics'
      ),
      databaseHelper.query(
        `SELECT status, COUNT(*)::int AS count
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - INTERVAL '24 hours'
          GROUP BY status`,
        undefined,
        'getStatistics'
      ),
      databaseHelper.query(
        `SELECT status, COUNT(*)::int AS count
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - INTERVAL '7 days'
          GROUP BY status`,
        undefined,
        'getStatistics'
      ),
      databaseHelper.query(
        `SELECT status, COUNT(*)::int AS count
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - INTERVAL '30 days'
          GROUP BY status`,
        undefined,
        'getStatistics'
      ),
      databaseHelper.query(
        `SELECT date_trunc('hour', added_date) AS hour,
                location,
                status,
                COUNT(*)::int AS count
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - INTERVAL '24 hours'
          GROUP BY hour, location, status
          ORDER BY hour`,
        undefined,
        'getStatistics'
      ),
      // The text comes from the signature check in the testrunner
      // (testrunner/src/jobsignature.js)
      databaseHelper.query(
        `SELECT location,
                MAX(finished_date) FILTER (WHERE status = 'completed') AS last_completed,
                (COUNT(*) FILTER (WHERE status = 'failed'
                   AND failed_reason LIKE '%has no valid signature%'
                   AND finished_date >= NOW() - INTERVAL '24 hours'))::int AS unsigned
           FROM sitespeed_io_test_runs
          WHERE added_date >= NOW() - INTERVAL '30 days'
          GROUP BY location`,
        undefined,
        'getStatistics'
      )
    ]);
    statsCache = {
      lastHour: tallyStatusRows(lastHourResult.rows),
      last24h: tallyStatusRows(last24hResult.rows),
      last7d: tallyStatusRows(last7dResult.rows),
      last30d: tallyStatusRows(last30dResult.rows),
      hourly: buildHourlyBuckets(hourlyResult.rows),
      hourlyByLocation: buildHourlyByLocation(hourlyResult.rows),
      byLocation: Object.fromEntries(
        locationResult.rows.map(row => [
          row.location,
          { lastCompleted: row.last_completed, unsigned: row.unsigned }
        ])
      )
    };
    statsCachedAt = now;
    return statsCache;
  } catch (error) {
    logError('Could not fetch admin statistics', error);
    // Don't break /admin when stats fail — return the previous good
    // value if we have one, otherwise zeros so the template renders.
    return statsCache || emptyStats();
  }
}

// The server writes these columns, so without the migration every new test
// fails to save. Stop at startup with the name of the migration instead.
const REQUIRED_COLUMNS = [
  ['from_api', 'boolean'],
  ['added_date', 'timestamp with time zone'],
  ['owner', 'text']
];

export async function checkDatabaseSchema() {
  const result = await DatabaseHelper.getInstance().query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'sitespeed_io_test_runs'",
    undefined,
    'checkDatabaseSchema'
  );
  const types = new Map(
    result.rows.map(row => [row.column_name, row.data_type])
  );
  const missing = REQUIRED_COLUMNS.filter(
    ([column, type]) => types.get(column) !== type
  );
  if (missing.length > 0) {
    throw new Error(
      `The database schema is too old (${missing.map(([column]) => column).join(', ')}). Apply the migrations in server/database/migrations/ that you did not apply yet, see the README.md there`
    );
  }
}

export async function testConnection(retries = 3, delay = 5000) {
  const test = 'SELECT 1 FROM sitespeed_io_test_runs';
  try {
    const databaseHelper = DatabaseHelper.getInstance();
    const result = await databaseHelper.query(
      test,
      undefined,
      'testConnection'
    );
    return result.rows[0];
  } catch (error) {
    logError(
      `Could not get a connection to the database (retries ${retries})`,
      error
    );

    if (retries > 0) {
      logger.error(
        `Retrying in ${delay / 1000} seconds... (${retries} retries left)`
      );
      await new Promise(resolve => setTimeout(resolve, delay));
      return testConnection(retries - 1, delay);
    }
    throw error;
  }
}
