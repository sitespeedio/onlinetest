import dayjs from 'dayjs';
import { getLogger } from '@sitespeed.io/log';

import DatabaseHelper from './databasehelper.js';

const logger = getLogger('sitespeedio.database.search');

const LIMITED_COLUMS =
  "id, location, test_type, run_date, added_date, finished_date, connectivity, browser_name, url, result_url, status, scripting_name, label, slug, from_api, owner, (COALESCE(configuration->>'webpagereplay', 'false') <> 'false' OR COALESCE(cli_params, '') LIKE '%--webpagereplay%') AS replay, configuration->'webpagereplay'->>'profile' AS replay_profile";

/**
 *  Get a test by text (searching).
 */
export async function getTestByText(text, limit, page, owner) {
  const searchData = help(text);
  const { where, parameters } = generateMatch(searchData);

  const offset = (page - 1) * limit;

  if (
    text &&
    where.length === 0 // actually we should always have some text
  ) {
    where.push('(url ILIKE $1 OR scripting_name ILIKE $1)');
    parameters.push(`%${text}%`);
  }

  if (owner !== undefined) {
    where.push('(owner = $' + (parameters.length + 1) + ' OR from_api)');
    parameters.push(owner);
  }

  const select =
    'SELECT ' +
    LIMITED_COLUMS +
    ' FROM sitespeed_io_test_runs where ' +
    where.join(' AND ') +
    ' ORDER BY added_date DESC LIMIT $' +
    (parameters.length + 1) +
    ' OFFSET $' +
    (parameters.length + 2);

  const count =
    'SELECT count(*) FROM sitespeed_io_test_runs where ' + where.join(' AND ');

  try {
    const numberOfHits = await DatabaseHelper.getInstance().query(
      count,
      parameters,
      'getTestByText count'
    );
    parameters.push(limit, offset);
    const result = await DatabaseHelper.getInstance().query(
      select,
      parameters,
      'getTestByText'
    );
    return { result: result.rows, count: numberOfHits.rows[0].count };
  } catch (error) {
    logger.error('Could not get test by text ', error);
    logger.error(select);
  }
}

function generateMatch(parameters) {
  const where = [];
  const parameters_ = [];

  if (parameters.urlPerfectMatch) {
    where.push('url = $' + (parameters_.length + 1));
    parameters_.push(parameters.urlPerfectMatch);
  } else if (parameters.url) {
    where.push('url ILIKE $' + (parameters_.length + 1));
    const likeMatch = parameters.url.startsWith('http')
      ? `${parameters.url}%`
      : `%${parameters.url}%`;

    parameters_.push(likeMatch);
  }

  if (parameters.browser) {
    where.push('browser_name = $' + (parameters_.length + 1));
    parameters_.push(parameters.browser.toLowerCase());
  }

  if (parameters.location) {
    where.push('location = $' + (parameters_.length + 1));
    parameters_.push(parameters.location);
  }

  if (parameters.label) {
    where.push('label = $' + (parameters_.length + 1));
    parameters_.push(parameters.label);
  }

  if (parameters.slug) {
    where.push('slug = $' + (parameters_.length + 1));
    parameters_.push(parameters.slug);
  }

  if (parameters.scriptingName) {
    where.push('scripting_name = $' + (parameters_.length + 1));
    parameters_.push(parameters.scriptingName);
  }

  if (parameters.date) {
    where.push('DATE(run_date) = $' + (parameters_.length + 1));
    if (parameters.date.toLowerCase() === 'today') {
      parameters_.push(dayjs().format('YYYY-MM-DD'));
    } else if (parameters.date.toLowerCase() === 'yesterday') {
      parameters_.push(dayjs().subtract(1, 'day').format('YYYY-MM-DD'));
    } else {
      parameters_.push(parameters.date);
    }
  }

  if (parameters.when) {
    switch (parameters.when) {
      case 'lasthour': {
        where.push('run_date >= $' + (parameters_.length + 1));
        parameters_.push(dayjs().subtract(1, 'hour').toISOString());
        break;
      }
      case 'today': {
        where.push('DATE(run_date) = $' + (parameters_.length + 1));
        parameters_.push(dayjs().format('YYYY-MM-DD'));
        break;
      }
      case 'yesterday': {
        where.push('DATE(run_date) = $' + (parameters_.length + 1));
        parameters_.push(dayjs().subtract(1, 'day').format('YYYY-MM-DD'));

        break;
      }
      case 'lastweek': {
        where.push('DATE(run_date) > $' + (parameters_.length + 1));
        parameters_.push(dayjs().subtract(1, 'week').format('YYYY-MM-DD'));

        break;
      }
      case 'lastmonth': {
        where.push('DATE(run_date) > $' + (parameters_.length + 1));
        parameters_.push(dayjs().subtract(1, 'month').format('YYYY-MM-DD'));

        break;
      }
      // No default
    }
  }

  // replay: matches every replay, replay:3g the replays with that profile
  if (parameters.replay !== undefined) {
    if (parameters.replay === '') {
      where.push(
        "(COALESCE(configuration->>'webpagereplay', 'false') <> 'false' OR COALESCE(cli_params, '') LIKE '%--webpagereplay%')"
      );
    } else {
      where.push(
        "configuration->'webpagereplay'->>'profile' = $" +
          (parameters_.length + 1)
      );
      parameters_.push(parameters.replay);
    }
  }

  if (parameters.testType) {
    where.push('test_type = $' + (parameters_.length + 1));
    parameters_.push(parameters.testType);
  }

  if (parameters.status) {
    where.push('status = $' + (parameters_.length + 1));
    parameters_.push(parameters.status);
  }

  if (parameters.before) {
    where.push('DATE(run_date) < $' + (parameters_.length + 1));
    parameters_.push(parameters.before);
  }

  if (parameters.after) {
    where.push('DATE(run_date) > $' + (parameters_.length + 1));
    parameters_.push(parameters.after);
  }

  return { where, parameters: parameters_, limit: parameters.limit };
}

function help(searchText) {
  let date,
    before,
    after,
    when,
    location,
    urlPerfectMatch,
    url,
    testType,
    browser,
    label,
    slug,
    scriptingName,
    status,
    replay,
    limit;

  const dateMatch = searchText.match(
    /date:\s*((\d{4}-\d{2}-\d{2})|today|yesterday)/
  );
  const beforeMatch = searchText.match(/before:\s*(\d{4}-\d{2}-\d{2})/);
  const afterMatch = searchText.match(/after:\s*(\d{4}-\d{2}-\d{2})/);
  const whenMatch = searchText.match(
    /when:\s*(.*?)(?=(replay:|date:|before:|after:|testType:|browser:|name:|slug:|status:|label:|http|$))/s
  );
  const locationMatch = searchText.match(
    /location:\s*(.*?)(?=(replay:|date:|before:|after:|testType:|browser:|name:|label:|slug:|status:|w:|when:|http|$))/s
  );
  const urlMatchPerfect = searchText.match(/(http\S*)/);
  const urlMatch = searchText.match(
    /url:\s*(.*?)(?=(replay:|date:|before:|after:|location:|browser:|name:|label:|slug:|status:|when:|$))/s
  );
  const testTypeMatch = searchText.match(
    /testType:\s*(.*?)(?=(replay:|date:|before:|after:|location:|browser:|name:|label:|slug:|status:|when:|http|$))/s
  );
  const browserMatch = searchText.match(
    /browser:\s*(.*?)(?=(replay:|date:|before:|after:|location:|testType:|name:|label:|slug:|status:|when:|http|$))/s
  );
  const labelMatch = searchText.match(
    /label:\s*(.*?)(?=(replay:|date:|before:|after:|location:|testType:|browser:|name:|when:|http|$))/s
  );
  const scriptingNameMatch = searchText.match(
    /name:\s*(.*?)(?=(replay:|date:|before:|after:|location:|testType:|browser:|label:|slug:|status:|when:|http|$))/s
  );

  const slugMatch = searchText.match(
    /slug:\s*(.*?)(?=(replay:|date:|before:|after:|location:|testType:|browser:|name:|when:|status:|http|$))/s
  );

  const statusMatch = searchText.match(
    /status:\s*(.*?)(?=(replay:|date:|before:|after:|location:|testType:|browser:|name:|slug:|when:|http|$))/s
  );

  const limitMatch = searchText.match(/limit:\s*(\d+)/);
  const replayMatch = searchText.match(/replay:(\S*)/);

  if (dateMatch) {
    date = dateMatch[1];
  }

  if (beforeMatch) {
    before = beforeMatch[1];
  }

  if (afterMatch) {
    after = afterMatch[1];
  }

  if (locationMatch) {
    location = locationMatch[1].trim();
  }

  limit = limitMatch ? limitMatch[1] : 100;

  if (urlMatch) {
    url = urlMatch[1].trim();
  } else if (urlMatchPerfect) {
    urlPerfectMatch = urlMatchPerfect[1].trim();
  }

  if (testTypeMatch) {
    testType = testTypeMatch[1].trim();
  }

  if (whenMatch) {
    when = whenMatch[1].trim();
  }

  if (browserMatch) {
    browser = browserMatch[1].trim();
  }

  if (labelMatch) {
    label = labelMatch[1].trim();
  }

  if (slugMatch) {
    slug = slugMatch[1].trim();
  }

  if (statusMatch) {
    status = statusMatch[1].trim();
  }

  if (replayMatch) {
    replay = replayMatch[1];
  }

  if (scriptingNameMatch) {
    scriptingName = scriptingNameMatch[1].trim();
  }

  return {
    date,
    location,
    before,
    after,
    when,
    url,
    urlPerfectMatch,
    testType,
    browser,
    label,
    slug,
    scriptingName,
    status,
    replay,
    limit
  };
}
