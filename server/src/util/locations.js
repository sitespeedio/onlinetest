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

export function getValidTestDomains(location) {
  return (
    getLocationSettings(location).validTestDomains ??
    nconf.any('valid:test:domains', 'validTestDomains')
  );
}
