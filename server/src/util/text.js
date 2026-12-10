import fs from 'node:fs';
import path from 'node:path';

import { nconf } from '../config.js';
import y18n from 'y18n';
import { getBaseFilePath } from './fileutil.js';
const locale = nconf.get('localization:locale');
const directory =
  nconf.get('localization:directory') || getBaseFilePath('./locales');

const myy18n = y18n({ updateFiles: false, locale, directory });
const english =
  locale === 'en'
    ? myy18n
    : y18n({ updateFiles: false, locale: 'en', directory });

function readKeys(language) {
  try {
    const file = path.join(directory, language + '.json');
    return new Set(Object.keys(JSON.parse(fs.readFileSync(file, 'utf8'))));
  } catch {
    return new Set();
  }
}
const localeKeys = readKeys(locale);

// A text that a language does not have yet is shown in English, not as the
// name of the key
export function getText(key, ...arguments_) {
  return localeKeys.has(key)
    ? myy18n.__(key, ...arguments_)
    : english.__(key, ...arguments_);
}
