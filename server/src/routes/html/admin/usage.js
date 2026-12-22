import { Router } from 'express';

import { getMostTested } from '../../../database/index.js';

export const usage = Router();

const TOP = 10;

function groupByLocation(rows, period, locations) {
  for (const row of rows) {
    const location = locations.get(row.location) ?? { day: [], week: [] };
    location[period].push(row);
    locations.set(row.location, location);
  }
}

usage.get('/', async function (request, response) {
  const [day, week] = await Promise.all([
    getMostTested('24 hours', TOP),
    getMostTested('7 days', TOP)
  ]);
  const locations = new Map();
  groupByLocation(week, 'week', locations);
  groupByLocation(day, 'day', locations);
  response.set('Cache-Control', 'no-store');
  response.render('admin/usage', {
    adminPage: 'usage',
    top: TOP,
    locations: [...locations].toSorted(([a], [b]) => a.localeCompare(b))
  });
});
