import { getLogger } from '@sitespeed.io/log';
const logger = getLogger('sitespeedio.server');

function isSameOrigin(request) {
  // Set by the browser for HTTPS and localhost, and a page cannot change it.
  const site = request.get('sec-fetch-site');
  if (site !== undefined) {
    return site === 'same-origin';
  }
  // Over plain HTTP the browser sends only Origin. Tools like curl send
  // neither, so they still work.
  const origin = request.get('origin');
  if (origin === undefined) {
    return true;
  }
  try {
    return new URL(origin).host === request.get('host');
  } catch {
    return false;
  }
}

// The browser sends the basic auth login with each request to the server,
// also with a form that another site submits. Refuse a change that comes
// from another site.
export const sameOriginOnly = (request, response, next) => {
  // With the default policy no-referrer, a form on an admin page sends
  // Origin: null, the same as a page on another site that hides its origin.
  response.set('Referrer-Policy', 'same-origin');
  if (
    request.method === 'GET' ||
    request.method === 'HEAD' ||
    isSameOrigin(request)
  ) {
    return next();
  }
  logger.info(
    'Refused %s %s from %s',
    request.method,
    request.path,
    request.get('sec-fetch-site') ?? request.get('origin')
  );
  response.status(403).send('Refused a request from another site.');
};
