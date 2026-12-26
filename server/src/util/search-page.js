import { nconf } from '../config.js';
import { getLatestTests } from '../database/index.js';
import { getTestByText } from '../database/search.js';

/**
 * One page of the latest tests, or of the tests that match the search
 * text, for the search page and the admin search. With an owner, only the
 * tests of that user and the tests from the API. An empty owner (a user who
 * did not sign in) gets only the tests from the API.
 */
export async function getSearchPage(query, owner) {
  const limit = query.limit || nconf.get('search:resultPerPage') || 100;
  const currentPage = Math.trunc(Number(query.page)) || 1;
  const data = await (query.search === '' || query.search === undefined
    ? getLatestTests(limit, currentPage, owner)
    : getTestByText(query.search, limit, currentPage, owner));

  const totalPages = Math.ceil(data.count / limit);
  const firstResultIndex = (currentPage - 1) * limit + 1;
  // Ensure lastResultIndex does not exceed total count
  const lastResultIndex = Math.min(
    firstResultIndex + data.result.length - 1,
    data.count
  );
  return { data, currentPage, totalPages, firstResultIndex, lastResultIndex };
}
