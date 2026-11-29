'use strict';
const { HttpError, json } = require('./http');
function handleError(res, err) {
  if (err instanceof HttpError) return json(res, err.status, { error: err.message });
  if (err && err.code === 'E_VALIDATION') {
    const fields = (err.issues || []).map(issue => issue.field + ': ' + issue.message);
    return json(res, 400, { error: 'Validation failed: ' + fields.join('; ') });
  }
  if (err && err.code === 'E_LIMIT') return json(res, 409, { error: 'Limit reached' });
  console.error(err);
  return json(res, 500, { error: 'Internal server error' });
}
module.exports = { handleError };
