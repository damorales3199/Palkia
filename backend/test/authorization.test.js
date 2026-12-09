const assert = require('node:assert/strict');
const { test } = require('node:test');
const userModel = require('../src/models/user.model');
const { requirePermission } = require('../src/middleware/resolve-user');

function checkPermission(isAllowed) {
  const result = { statusCode: null, view: null, locals: null };
  const req = { currentUser: { id: 4, roleId: 2 } };
  const res = {
    status(statusCode) {
      result.statusCode = statusCode;
      return this;
    },
    render(view, locals) {
      result.view = view;
      result.locals = locals;
      return result;
    }
  };
  const completion = new Promise((resolve, reject) => {
    requirePermission('administrador.usuarios')(req, res, (error) => {
      if (error) {
        reject(error);
        return;
      }
      result.next = true;
      resolve(result);
    });
    if (!isAllowed) {
      const originalRender = res.render;
      res.render = (view, locals) => {
        originalRender.call(res, view, locals);
        resolve(result);
        return result;
      };
    }
  });

  return { completion, req };
}

test('permission middleware allows an account with the required database permission', async () => {
  const originalHasPermission = userModel.hasPermission;
  userModel.hasPermission = async (roleId, permission) => {
    assert.equal(roleId, 2);
    assert.equal(permission, 'administrador.usuarios');
    return true;
  };

  try {
    const { completion } = checkPermission(true);
    const result = await completion;
    assert.equal(result.next, true);
    assert.equal(result.statusCode, null);
  } finally {
    userModel.hasPermission = originalHasPermission;
  }
});

test('permission middleware blocks accounts without the required database permission', async () => {
  const originalHasPermission = userModel.hasPermission;
  userModel.hasPermission = async () => false;

  try {
    const { completion } = checkPermission(false);
    const result = await completion;
    assert.equal(result.statusCode, 403);
    assert.equal(result.view, 'dashboard/forbidden');
  } finally {
    userModel.hasPermission = originalHasPermission;
  }
});
