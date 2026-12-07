import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

import { nconf } from '../config.js';
import express from 'express';

import { getLogger } from '@sitespeed.io/log';
const logger = getLogger('sitespeedio.server');

import { getBaseFilePath } from '../util/fileutil.js';

// SYNC: testrunner/src/utility.js applies the same list to user-supplied
// extras at execution time. This copy filters the CLI picker so the same
// options are not even suggested.
const BLOCKED_FLAG_PATTERNS = [
  '--browsertime.preScript',
  '--preScript',
  '--browsertime.postScript',
  '--postScript',
  '--browsertime.userTimingAddNav',
  '--userTimingAddNav',
  '--browsertime.firefox.binaryPath',
  '--firefox.binaryPath',
  '--browsertime.chrome.binaryPath',
  '--chrome.binaryPath',
  '--browsertime.edge.binaryPath',
  '--edge.binaryPath',
  '--browsertime.safari.binaryPath',
  '--safari.binaryPath',
  '--browsertime.firefox.geckodriverPath',
  '--firefox.geckodriverPath',
  '--browsertime.chrome.args',
  '--chrome.args',
  '--browsertime.firefox.args',
  '--firefox.args',
  '--browsertime.edge.args',
  '--edge.args',
  '--browsertime.firefox.preference',
  '--firefox.preference',
  '--browsertime.firefox.acceptInsecureCerts',
  '--firefox.acceptInsecureCerts',
  '--config',
  '--plugins',
  '--graphite',
  '--influxdb',
  '--datadog',
  '--s3',
  '--gcs',
  '--grafana',
  '--scp',
  '--slack',
  '--matrix',
  '--opensearch',
  '--webhook',
  '--api',
  '--resultBaseURL',
  '--outputFolder',
  '--trend.path',
  '--verbose',
  '-v',
  '-vv',
  '-vvv'
];

function isBlockedFlag(token) {
  if (typeof token !== 'string') return false;
  const eq = token.indexOf('=');
  const name = eq === -1 ? token : token.slice(0, eq);
  for (const p of BLOCKED_FLAG_PATTERNS) {
    if (name === p || name.startsWith(p + '.')) return true;
  }
  return false;
}

let cachedFilteredHelp;
function getFilteredHelp() {
  if (cachedFilteredHelp !== undefined) return cachedFilteredHelp;
  try {
    const raw = fs.readFileSync(
      getBaseFilePath(path.join('public', 'sitespeed-help.json')),
      'utf8'
    );
    const entries = JSON.parse(raw);
    const filtered = entries.filter(entry =>
      (entry.flags || []).every(f => !isBlockedFlag(f))
    );
    cachedFilteredHelp = JSON.stringify(filtered);
    logger.info(
      `Filtered sitespeed-help.json: ${entries.length} → ${filtered.length} options (blocked ${entries.length - filtered.length} for safety)`
    );
  } catch (error) {
    logger.error('Could not load sitespeed-help.json for filtering', error);
    cachedFilteredHelp = '[]';
  }
  return cachedFilteredHelp;
}

/**
 * A short hash of all files in public/js, public/css and public/img. Use
 * it as the cache buster for these files, so a browser gets new files when
 * the content changes, also when the server version stays the same.
 */
export function getAssetVersion() {
  const hash = createHash('sha256');
  for (const directory of ['js', 'css', 'img']) {
    const base = getBaseFilePath(path.join('public', directory));
    const files = fs
      .readdirSync(base, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => path.join(entry.parentPath, entry.name))
      .toSorted();
    for (const file of files) {
      hash.update(path.relative(base, file));
      hash.update(fs.readFileSync(file));
    }
  }
  return hash.digest('hex').slice(0, 12);
}

export function setupStatic(app) {
  app.use(
    '/img',
    express.static(getBaseFilePath(path.join('public', 'img')), {
      maxAge: '366 days'
    })
  );

  app.use(
    '/css',
    express.static(getBaseFilePath(path.join('public', 'css')), {
      maxAge: '366 days'
    })
  );

  app.use(
    '/js',
    express.static(getBaseFilePath(path.join('public', 'js')), {
      maxAge: '366 days'
    })
  );

  app.use(
    '/fonts',
    express.static(getBaseFilePath(path.join('public', 'fonts')), {
      maxAge: '366 days'
    })
  );

  app.use(
    '/compare',
    express.static(getBaseFilePath(path.join('public', 'compare')), {
      maxAge: '10 minutes'
    })
  );

  // Browsers and crawlers ask for /favicon.ico when a page has no icon link,
  // for example the JSON from the API.
  app.get('/favicon.ico', (request, response) => {
    response.redirect(301, nconf.get('html:favicon-32:path'));
  });

  app.get('/sitespeed-help.json', (request, response) => {
    response.type('application/json').send(getFilteredHelp());
  });

  // The tests are removed after some time, and the admin page and the API
  // are not for search engines.
  app.get('/robots.txt', (request, response) => {
    response
      .type('text/plain')
      .send(
        [
          'User-agent: *',
          'Disallow: /search/',
          'Disallow: /result/',
          'Disallow: /admin/',
          'Disallow: /api/',
          'Disallow: /compare-redirect',
          ''
        ].join('\n')
      );
  });

  if (!nconf.get('html:extras:path')) {
    return;
  }

  logger.info(
    'Setting up extra folder /extras to ' + nconf.get('html:extras:path')
  );
  app.use(
    '/extras',
    express.static(nconf.get('html:extras:path'), {
      maxAge: '10 minutes'
    })
  );
}
