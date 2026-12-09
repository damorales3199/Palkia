const crypto = require('node:crypto');

function ensureCsrfToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }

  return req.session.csrfToken;
}

function csrfProtection(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }

  const expected = req.session && req.session.csrfToken;
  const provided = req.get('x-csrf-token');
  if (
    typeof expected !== 'string'
    || typeof provided !== 'string'
    || expected.length !== provided.length
    || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
  ) {
    res.status(403).json({ message: 'La solicitud expiró o no es válida. Recarga la página e inténtalo de nuevo.' });
    return;
  }

  next();
}

module.exports = { ensureCsrfToken, csrfProtection };
