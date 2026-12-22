import { nconf } from '../config.js';

// Show the value of these settings only as set or not set
const SECRET = /password|secret|key|token/i;
// Free sitespeed.io configuration can hold secrets with any name
const HIDDEN = new Set(['sitespeed.io']);
const LOCATION_KEYS = [
  'validTestDomains',
  'maxQueueSize',
  'supporter:name',
  'supporter:url',
  'supporter:logo',
  'supporter:text'
];
// The name in .env of a setting that does not follow the path of its key
const ENV_NAMES = { validTestDomains: 'valid:test:domains' };
const SOURCES = [
  ['argv', 'command line'],
  ['env', '.env'],
  ['local', 'server.local.yaml'],
  ['defaults', 'default']
];

function isSet(value) {
  return (value ?? '') !== '';
}

function format(path, value) {
  if (!isSet(value)) return;
  if (SECRET.test(path)) return 'set';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function getSetting(path, envPath = ENV_NAMES[path]) {
  const paths = envPath ? [envPath, path] : [path];
  const found = SOURCES.filter(([store]) =>
    paths.some(key => isSet(nconf.stores[store]?.get(key)))
  );
  const [store, source] = found[0] ?? [];
  // Not nconf.any(): it skips false
  const value = format(
    path,
    paths.map(key => nconf.get(key)).find(value => isSet(value))
  );
  const overridden = found
    .slice(1)
    .find(([other]) => other !== 'defaults' && other !== store);
  return {
    name: path.replaceAll(':', '.'),
    envName: (envPath ?? path).replaceAll(':', '_').toUpperCase(),
    value,
    source: value ? source : undefined,
    overrides: overridden?.[1]
  };
}

// Only the settings in server.yaml, so a setting that only comes from the
// environment (like a password) is never shown
function getPaths(config, prefix = '') {
  const paths = [];
  const entries = Object.entries(config ?? {});
  for (const [key, value] of entries) {
    const path = prefix + key;
    if (!prefix && (key === 'locations' || HIDDEN.has(key))) continue;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      paths.push(...getPaths(value, path + ':'));
    } else {
      paths.push(path);
    }
  }
  return paths;
}

export function getSettings() {
  const settings = getPaths(nconf.stores.defaults?.store).map(path =>
    getSetting(path)
  );
  const locations = Object.keys(nconf.get('locations') ?? {});
  for (const location of locations) {
    for (const key of LOCATION_KEYS) {
      // .env gives the key in lower case
      const path = `locations:${location}:${key}`;
      const setting = getSetting(
        path,
        `locations:${location}:${key.toLowerCase()}`
      );
      if (setting.value) settings.push(setting);
    }
  }
  // .env gives the name of a location in lower case, so a location in both
  // .env and server.local.yaml has two names, and the server uses only one
  const warnings = locations
    .filter(
      (location, index) =>
        locations.findIndex(
          other => other.toLowerCase() === location.toLowerCase()
        ) !== index
    )
    .map(
      location =>
        `The location ${location} is set both in .env and in server.local.yaml. The server uses only one of them: set it in one place.`
    );
  return { settings, warnings };
}
