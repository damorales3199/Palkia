const test = require('node:test');
const assert = require('node:assert/strict');
const { roles } = require('../src/config/role-config');
const { rolePreviews, sectionPreviews } = require('../src/config/role-preview');

test('every configured role has a dashboard preview and activity list', () => {
  for (const roleName of Object.keys(roles)) {
    const preview = rolePreviews[roleName];
    assert.ok(preview, `Missing dashboard preview for ${roleName}`);
    assert.ok(preview.welcome);
    assert.equal(preview.metrics.length, 3);
    assert.ok(preview.activityRows.length > 0);
    assert.ok(preview.activityRows.every((row) => row.length === 4));
  }
});

test('every role module has a complete preview table', () => {
  for (const [roleName, roleConfig] of Object.entries(roles)) {
    for (const permission of roleConfig.permissions) {
      const section = permission.key.split('.').pop();
      if (section === 'dashboard') {
        continue;
      }

      const preview = sectionPreviews[section];
      assert.ok(preview, `Missing preview for ${roleName}.${section}`);
      assert.ok(preview.description);
      assert.ok(preview.columns.length > 0);
      assert.ok(preview.rows.length > 0);
      assert.ok(
        preview.rows.every((row) => row.length === preview.columns.length),
        `Invalid table rows for ${roleName}.${section}`
      );
    }
  }
});
