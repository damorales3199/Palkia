const assert = require('node:assert/strict');
const { test } = require('node:test');
const userModel = require('../src/models/user.model');
const { resolveUser } = require('../src/middleware/resolve-user');
const authController = require('../src/api/controllers/auth.controller');

function resolveRequest(authVersion) {
  const req = {
    session: {
      user: { id: 15, authVersion },
      destroy(callback) {
        callback(null);
      }
    }
  };
  const result = { clearedCookie: false, destination: null, currentUser: null };
  const res = {
    locals: {},
    clearCookie() {
      result.clearedCookie = true;
    },
    redirect(destination) {
      result.destination = destination;
      return result;
    }
  };

  const completion = new Promise((resolve, reject) => {
    res.redirect = (destination) => {
      result.destination = destination;
      resolve(result);
      return result;
    };

    resolveUser(req, res, (error) => {
      if (error) {
        reject(error);
        return;
      }
      result.currentUser = req.currentUser || null;
      resolve(result);
    });
  });

  return { completion, result, req };
}

test('sessions with an old authentication version are destroyed', async () => {
  const originalFindById = userModel.findById;
  userModel.findById = async () => ({
    id: 15,
    nombre: 'Ada Lovelace',
    correo: 'ada@example.com',
    estado: 'activo',
    auth_version: 1,
    rol_id: 2,
    rol: 'cliente'
  });

  try {
    const { completion, result } = resolveRequest(0);
    await completion;
    assert.equal(result.clearedCookie, true);
    assert.equal(result.destination, '/?login=required');
  } finally {
    userModel.findById = originalFindById;
  }
});

test('sessions with the current authentication version remain valid', async () => {
  const originalFindById = userModel.findById;
  userModel.findById = async () => ({
    id: 15,
    nombre: 'Ada Lovelace',
    correo: 'ada@example.com',
    estado: 'activo',
    auth_version: 1,
    rol_id: 2,
    rol: 'cliente'
  });

  try {
    const { completion, result, req } = resolveRequest(1);
    await completion;
    assert.equal(result.destination, null);
    assert.equal(req.currentUser.authVersion, 1);
    assert.match(req.session.csrfToken, /^[a-f0-9]{64}$/);
  } finally {
    userModel.findById = originalFindById;
  }
});

test('session lookup clears a session after a password reset changes its version', async () => {
  const originalFindById = userModel.findById;
  userModel.findById = async () => ({
    id: 15,
    estado: 'activo',
    auth_version: 1
  });
  let destroyed = false;
  let clearedCookie = false;
  let body;
  const req = {
    session: {
      user: { id: 15, authVersion: 0 },
      destroy(callback) {
        destroyed = true;
        callback(null);
      }
    }
  };
  try {
    await new Promise((resolve, reject) => {
      authController.currentUser(req, {
        clearCookie() {
          clearedCookie = true;
        },
        json(value) {
          body = value;
          resolve();
        }
      }, reject);
    });
    assert.equal(destroyed, true);
    assert.equal(clearedCookie, true);
    assert.deepEqual(body, { user: null });
  } finally {
    userModel.findById = originalFindById;
  }
});
