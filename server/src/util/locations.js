import { nconf } from '../config.js';

// The server reads the names in .env in lower case, so
// LOCATIONS_FRANKFURT_MAXQUEUESIZE gives the location frankfurt and the key
// maxqueuesize. Match the names of locations without case.
function findLocation(locations, location) {
  if (Object.hasOwn(locations, location)) return locations[location];
  const name = location.toLowerCase();
  const key = Object.keys(locations).find(key => key.toLowerCase() === name);
  return key === undefined ? undefined : locations[key];
}

/**
 * The settings of one location in locations in server.yaml (or
 * LOCATIONS_<NAME>_<KEY> in .env), for example a location that a supporter
 * pays for. A location without settings uses the settings of the server.
 */
export function getLocationSettings(location) {
  const locations = nconf.get('locations');
  if (!location || !locations || typeof locations !== 'object') return {};
  const settings = findLocation(locations, location) ?? {};
  return {
    validTestDomains: settings.validTestDomains ?? settings.validtestdomains,
    maxQueueSize: settings.maxQueueSize ?? settings.maxqueuesize,
    supporter: settings.supporter
  };
}

/**
 * The text of a supporter. With a list of texts, the page of a test always
 * gets the same text from its id, because the page loads again while the
 * test runs. Without an id, the text is random.
 */
export function getSupporterText(supporter, id) {
  const texts = [supporter?.text].flat().filter(Boolean);
  if (texts.length < 2) return texts[0];
  const index = id
    ? [...String(id)].reduce((sum, char) => sum + char.codePointAt(0), 0)
    : Math.floor(Math.random() * texts.length);
  return texts[index % texts.length];
}

// A list of plain domains ("example.com, mysite.org") allows each domain
// and its subdomains. As a regular expression, example.com also matched
// example.com.evil.net and notexample.com. Any other value is a regular
// expression.
const DOMAIN_LIST =
  /^\s*[\w-]+(?:\.[\w-]+)+(?:\s*,\s*[\w-]+(?:\.[\w-]+)+)*\s*$/;

/**
 * If validTestDomains allows the host name. Throws when validTestDomains
 * is not a valid regular expression.
 */
export function isAllowedDomain(hostname, validTestDomains) {
  const host = hostname.toLowerCase();
  return DOMAIN_LIST.test(validTestDomains)
    ? validTestDomains
        .split(',')
        .map(domain => domain.trim().toLowerCase())
        .some(domain => host === domain || host.endsWith('.' + domain))
    : new RegExp(validTestDomains).test(hostname);
}

/**
 * The domains that a location can test, when validTestDomains is a list,
 * so the start page can show them. A regular expression cannot be shown
 * as a list, so then undefined.
 */
export function getAllowedDomainList(location) {
  const validTestDomains = getValidTestDomains(location);
  return typeof validTestDomains === 'string' &&
    DOMAIN_LIST.test(validTestDomains)
    ? validTestDomains.split(',').map(domain => domain.trim())
    : undefined;
}

export function getValidTestDomains(location) {
  return (
    getLocationSettings(location).validTestDomains ??
    nconf.any('valid:test:domains', 'validTestDomains')
  );
}
