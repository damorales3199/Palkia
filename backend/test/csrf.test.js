const assert = require('node:assert/strict');
const { test } = require('node:test');
const { ensureCsrfToken, csrfProtection } = require('../src/middleware/csrf');

function runCsrfRequest(token, expected = 'a'.repeat(64)) {
  const req = {
    method: 'POST',
    session: { csrfToken: expected },
    get: () => token
  };
  const result = { next: false, statusCode: null, body: null };
  const res = {
    status(code) {
      result.statusCode = code;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    }
  };

  csrfProtection(req, res, () => {
    result.next = true;
  });
  return result;
}

test('CSRF token is random, stable for a session, and accepted only when matched', () => {
  const req = { session: {} };
  const firstToken = ensureCsrfToken(req);

  assert.match(firstToken, /^[a-f0-9]{64}$/);
  assert.equal(ensureCsrfToken(req), firstToken);
  assert.equal(runCsrfRequest(firstToken, firstToken).next, true);
});

test('CSRF protection rejects missing and invalid tokens', () => {
  const missing = runCsrfRequest(undefined);
  const invalid = runCsrfRequest('b'.repeat(64));

  assert.equal(missing.statusCode, 403);
  assert.equal(invalid.statusCode, 403);
  assert.equal(missing.next, false);
  assert.equal(invalid.next, false);
});
