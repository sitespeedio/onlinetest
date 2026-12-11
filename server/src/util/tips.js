import fs from 'node:fs';

import { load as loadYaml } from 'js-yaml';

import { getBaseFilePath } from './fileutil.js';

// The tips on the page of a running test, from config/tips.yaml
export const tips = (
  loadYaml(fs.readFileSync(getBaseFilePath('./config/tips.yaml'), 'utf8')) ?? []
).map(String);
