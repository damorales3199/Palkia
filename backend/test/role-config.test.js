const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getRoleConfig, roles } = require('../src/config/role-config');

test('every configured role has a unique home and permission-backed navigation', () => {
  const roleConfigs = Object.values(roles);
  const homes = roleConfigs.map((role) => role.home);

  assert.equal(new Set(homes).size, roleConfigs.length);
  for (const role of roleConfigs) {
    assert.ok(role.permissions.some((item) => item.path === role.home));
    assert.ok(role.permissions.every((item) => item.key && item.path && item.label));
  }
});

test('role lookup is case-insensitive and rejects unknown roles', () => {
  assert.equal(getRoleConfig('ADMINISTRADOR').home, '/administrador');
  assert.equal(getRoleConfig('unknown'), null);
});
