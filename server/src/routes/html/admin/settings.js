import { Router } from 'express';

import { getSettings } from '../../../util/settings.js';

export const settings = Router();

settings.get('/', function (request, response) {
  response.set('Cache-Control', 'no-store');
  response.render('admin/settings', {
    adminPage: 'settings',
    ...getSettings()
  });
});
