import { nconf } from '../config.js';

/**
 * The settings of one location in locations in server.yaml (or LOCATIONS in
 * .env as JSON), for example a location that a supporter pays for. A location
 * without settings uses the settings of the server.
 */
export function getLocationSettings(location) {
  const locations = nconf.get('locations');
  if (!location || !locations || typeof locations !== 'object') return {};
  return Object.hasOwn(locations, location) ? (locations[location] ?? {}) : {};
}

export function getValidTestDomains(location) {
  return (
    getLocationSettings(location).validTestDomains ??
    nconf.any('valid:test:domains', 'validTestDomains')
  );
}
