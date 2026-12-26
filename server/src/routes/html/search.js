import { Router } from 'express';
import { createRequire } from 'node:module';
import path from 'node:path';

import { nconf } from '../../config.js';

import { getText } from '../../util/text.js';
import { getSearchPage } from '../../util/search-page.js';
import { getSignedInUser } from '../../util/user.js';
import dayjs from 'dayjs';

const require = createRequire(import.meta.url);
const version = require('../../../package.json').version;

export const search = Router();

function shortURL(url, longVersion) {
  if (longVersion) {
    if (url.length > 100) {
      let shortUrl = url.replace(/\?.*/, '');
      url = shortUrl.slice(0, 80) + '...' + shortUrl.slice(-17);
    }
  } else {
    if (url.length > 40) {
      let shortUrl = url.replace(/\?.*/, '');
      url = shortUrl.slice(0, 20) + '...' + shortUrl.slice(-17);
    }
  }
  return url;
}

function fixScriptName(name) {
  return path.basename(name);
}

search.get('/', async function (request, response) {
  const onlyOwnTests = nconf.get('search:onlyOwnTests') === true;
  const owner = onlyOwnTests ? (getSignedInUser(request) ?? '') : undefined;
  const signInNeeded = onlyOwnTests && !owner;
  const { data, currentPage, totalPages, firstResultIndex, lastResultIndex } =
    await getSearchPage(request.query, owner);

  response.render('search', {
    bodyId: 'search',
    title: getText('search.pagetitle'),
    description: getText('search.pagedescription'),
    getText,
    nconf,
    data,
    dayjs,
    shortURL,
    fixScriptName,
    search: request.query?.search || '',
    currentPage: currentPage,
    totalPages: totalPages,
    firstResultIndex,
    lastResultIndex,
    searchQuery: decodeURIComponent(request.query.search || ''),
    onlyOwnTests,
    signInNeeded,
    serverVersion: version
  });
});
