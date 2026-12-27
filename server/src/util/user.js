import NodeCache from 'node-cache';
import { getLogger } from '@sitespeed.io/log';
import { nconf } from '../config.js';
import { getText } from './text.js';

const logger = getLogger('sitespeedio.server.user');
const ONE_DAY = 24 * 60 * 60;

// Caddy sets these headers from oauth2-proxy when the login is on, and
// removes them when a client sends them (deploy/Caddyfile).
export function getSignedInUser(request) {
  return (
    request.get('x-auth-request-user') || request.get('x-auth-request-email')
  );
}

const ONE_HOUR = 60 * 60;
const testsPerUser = new NodeCache({ checkperiod: 120 });

// Count a test for the user. Returns false when the user already added
// maxTestsPerUserPerHour tests in the hour that started with the first test.
export function countTestForUser(user) {
  // Not nconf.any(): it skips 0, so 0 in .env could not turn the limit off.
  const maxTests =
    nconf.get('maxtestsperuserperhour') ??
    nconf.get('maxTestsPerUserPerHour') ??
    0;
  if (!user || maxTests <= 0) {
    return true;
  }
  const count = testsPerUser.get(user) ?? 0;
  if (count >= maxTests) {
    return false;
  }
  // Keep the end of the hour, because set() starts a new TTL
  const expires = testsPerUser.getTtl(user);
  const ttl = expires ? Math.max(1, (expires - Date.now()) / 1000) : ONE_HOUR;
  testsPerUser.set(user, count + 1, ttl);
  return true;
}

// When the GitHub account of each user was made. A day in the cache keeps
// the calls to GitHub few, and an account does not get younger.
const accountCreated = new NodeCache({ stdTTL: ONE_DAY, checkperiod: 600 });

async function getAccountCreated(user, token) {
  const cached = accountCreated.get(user);
  if (cached) {
    return cached;
  }
  const response = await fetch('https://api.github.com/user', {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'sitespeed.io-onlinetest'
    },
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) {
    const error = new Error(`GitHub answered ${response.status}`);
    error.status = response.status;
    throw error;
  }
  const account = await response.json();
  const created = Date.parse(account.created_at);
  if (Number.isNaN(created)) {
    throw new TypeError('GitHub did not tell when the account was made');
  }
  accountCreated.set(user, created);
  return created;
}

// A new GitHub account is free, so a minimum age stops a blocked user who
// makes a new account. oauth2-proxy gives the token of the user to ask
// GitHub (OAUTH2_PROXY_PASS_ACCESS_TOKEN).
export function getMinAccountAgeDays() {
  return (
    nconf.get('mingithubaccountagedays') ??
    nconf.get('minGitHubAccountAgeDays') ??
    0
  );
}

async function isAccountOldEnough(request, user) {
  const minDays = getMinAccountAgeDays();
  if (minDays <= 0) {
    return true;
  }
  const token = request.get('x-auth-request-access-token');
  if (!token) {
    throw new Error(
      'No GitHub token from oauth2-proxy. Set OAUTH2_PROXY_PASS_ACCESS_TOKEN=true and copy the X-Auth-Request-Access-Token header in the reverse proxy.'
    );
  }
  const created = await getAccountCreated(user, token);
  return Date.now() - created >= minDays * ONE_DAY * 1000;
}

// The provider comes from the same .env as oauth2-proxy, and oauth2-proxy
// uses GitHub when OAUTH2_PROXY_PROVIDER is not set.
export function isGitHubLogin() {
  return (nconf.get('oauth2:proxy:provider') ?? 'github') === 'github';
}

export function isSignInExpired(message) {
  return message === getText('error.githubsigninexpired');
}

/**
 * Check if the signed-in user can add a test now, and count the test.
 * @returns {Promise<string|undefined>} The error to show, or undefined.
 */
export async function checkSignedInUser(request) {
  const user = getSignedInUser(request);
  if (!user) {
    return;
  }
  try {
    if (!(await isAccountOldEnough(request, user))) {
      return getText(
        'error.githubaccounttooyoung',
        nconf.get('mingithubaccountagedays') ??
          nconf.get('minGitHubAccountAgeDays')
      );
    }
  } catch (error) {
    // Refuse the test: a check that fails open lets every new account in
    logger.error('Could not check the GitHub account of %s: %s', user, error);
    // GitHub revoked the token, for example after 10 sign-ins with the app.
    // To try again does not help, but a new sign-in gives a new token.
    return getText(
      error.status === 401
        ? 'error.githubsigninexpired'
        : 'error.githubaccountcheckfailed'
    );
  }
  if (!countTestForUser(user)) {
    return getText('error.toomanytestsperuser');
  }
}
