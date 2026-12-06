import { timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';

import { nconf } from '../config.js';
import { getLogger } from '@sitespeed.io/log';
const logger = getLogger('sitespeedio.server');
import { getText } from '../util/text.js';

// Compare two strings without leaking the prefix length through timing.
// timingSafeEqual requires equal-length buffers, so pad both to the same
// length first and then xor in a length-equality flag.
// A default parameter does not change null, and null must be ''.
// eslint-disable-next-line unicorn/prefer-default-parameters
function safeCompare(a, b) {
  const aBuf = Buffer.from(String(a ?? ''));
  const bBuf = Buffer.from(String(b ?? ''));
  const length = Math.max(aBuf.length, bBuf.length, 1);
  const aPad = Buffer.alloc(length);
  const bPad = Buffer.alloc(length);
  aBuf.copy(aPad);
  bBuf.copy(bPad);
  return timingSafeEqual(aPad, bPad) && aBuf.length === bBuf.length;
}

// Resolve the key from any of the places a client might supply it: the JSON
// body (used by the sitespeed.io CLI on /api/add), an X-API-Key header, or
// an `api.key` query parameter. The query/header forms exist so GETs that
// have no body (status, har, result) can be protected via api.protectReads.
function getKeyFromRequest(request) {
  return (
    request.body?.api?.key ??
    request.get?.('x-api-key') ??
    request.query?.['api.key'] ??
    request.query?.apiKey
  );
}

function isSet(value) {
  return value != undefined && value !== '';
}

// api.key is one key for everyone. api.keys has a key per user
// (API_KEYS_<NAME> in .env), so you can give the API to some users and
// take it away from one of them.
function getKeys() {
  const keys = [];
  if (isSet(nconf.get('api:key'))) {
    keys.push({ name: 'default', key: nconf.get('api:key') });
  }
  const keysPerUser = nconf.get('api:keys') ?? {};
  for (const [name, key] of Object.entries(keysPerUser)) {
    if (isSet(key)) {
      keys.push({ name, key });
    }
  }
  return keys;
}

export const validateKey = (request, response, next) => {
  const keys = getKeys();
  // Without a key anyone could choose the Docker image and the
  // sitespeed.io configuration, so the API stays closed.
  if (keys.length === 0) {
    logger.info('API call refused because no API key is set');
    return response.status(403).json({
      message: getText('error.apidisabled')
    });
  }
  // If a key is setup, verify it
  const keyFromRequest = getKeyFromRequest(request);
  // Compare with every key, so the time does not tell which key matched.
  let keyName;
  for (const { name, key } of keys) {
    if (safeCompare(keyFromRequest, key)) {
      keyName = name;
    }
  }
  if (keyName === undefined) {
    // Don't log the supplied key — typos and stale secrets used to land
    // in long-lived log aggregation. Don't echo it back in the response
    // either; the client already knows what they sent.
    logger.info('Invalid API key supplied');
    return response.status(403).json({
      message: getText('error.invalidkey')
    });
  }
  request.apiKeyName = keyName;
  next();
};

// Same key check, but only enforced when `api.protectReads` (or
// `api.protectreads` via env) is set. Lets operators opt into requiring the
// API key on read endpoints (status / har / result / testRunners) without
// breaking deployments that have always served results publicly.
export const validateKeyForReads = (request, response, next) => {
  return nconf.any('api:protectreads', 'api:protectReads')
    ? validateKey(request, response, next)
    : next();
};
