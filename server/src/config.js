import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';
import nconf from 'nconf';
import { load as loadYaml } from 'js-yaml';

import { getBaseFilePath } from './util/fileutil.js';

// Load .env first from cwd (so running `node app.js` from the server
// dir keeps working), then from the project root so the per-package
// scripts (`npm start --prefix server`) pick up the single root .env
// that the .env.example.local docs describe. dotenv calls are additive
// and never overwrite already-set vars, so this is order-safe. In
// Docker the root path doesn't resolve to a real file — env vars come
// from docker-compose's env_file directive — and the call no-ops.
dotenv.config({ quiet: true });
dotenv.config({
  quiet: true,
  path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.env')
});

const defaultConfig = getBaseFilePath('./config/server.yaml');

// Map each lower case key path (html_uselighthouse) to its name in
// server.yaml (html_useLighthouse).
function getKeyNames(config, prefix = '') {
  const names = new Map();
  const entries = Object.entries(config ?? {});
  for (const [key, value] of entries) {
    const name = prefix + key;
    names.set(name.toLowerCase(), name);
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const childNames = getKeyNames(value, name + '_');
    for (const [lowerCase, original] of childNames) {
      names.set(lowerCase, original);
    }
  }
  return names;
}

const keyNames = getKeyNames(loadYaml(fs.readFileSync(defaultConfig, 'utf8')));

nconf.argv();

// nconf makes the name of each variable lower case, but some keys in
// server.yaml have upper case letters. Give the variable the name of the
// key, so that each setting in server.yaml can come from .env
// (HTML_USELIGHTHOUSE=true).
nconf.env({
  parseValues: true,
  separator: '_',
  lowerCase: true,
  transform: ({ key, value }) => ({ key: keyNames.get(key) ?? key, value })
});

// Your own settings in server.local.yaml override the defaults, and .env
// overrides both. Look in the project root, like for .env, and next to
// server.yaml, where Docker mounts the file. Updates do not change it.
const localConfigFile = [
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../server.local.yaml'
  ),
  getBaseFilePath('./config/server.local.yaml')
  // A folder means that Docker mounted a file that did not exist
].find(file => fs.existsSync(file) && fs.statSync(file).isFile());

// js-yaml cannot read a file with only comments, which is how update.sh
// makes the file. Such a file has no settings.
function hasSettings(content) {
  return content.split('\n').some(line => {
    const text = line.trim();
    return text !== '' && !text.startsWith('#');
  });
}

if (localConfigFile) {
  try {
    const content = fs.readFileSync(localConfigFile, 'utf8');
    nconf.add('local', {
      type: 'literal',
      store: hasSettings(content) ? (loadYaml(content) ?? {}) : {}
    });
  } catch (error) {
    console.error('Error reading the local configuration file:', error);
    // eslint-disable-next-line unicorn/no-process-exit
    process.exit(1);
  }
}

const configFile = nconf.get('config')
  ? path.resolve(process.cwd(), nconf.get('config'))
  : defaultConfig;

const fileExtension = path.extname(configFile).toLowerCase();

let configFromFile;

try {
  const fileContent = fs.readFileSync(configFile, 'utf8');

  if (fileExtension === '.json') {
    configFromFile = JSON.parse(fileContent);
  } else if (fileExtension === '.yaml' || fileExtension === '.yml') {
    configFromFile = loadYaml(fileContent);
  } else {
    throw new Error(
      'Unsupported configuration file type. Only JSON and YAML are supported.'
    );
  }

  nconf.defaults(configFromFile);
} catch (error) {
  console.error('Error reading configuration file:', error);
  // eslint-disable-next-line unicorn/no-process-exit
  process.exit(1);
}

export { default as nconf } from 'nconf';
