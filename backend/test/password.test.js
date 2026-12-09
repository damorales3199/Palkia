const assert = require('node:assert/strict');
const { test } = require('node:test');
const { hashPassword, verifyPassword } = require('../src/services/auth.service');

test('password hashes are salted and verify only the original password', async () => {
  const password = 'un-secreto-largo-123';
  const firstHash = await hashPassword(password);
  const secondHash = await hashPassword(password);

  assert.notEqual(firstHash, secondHash);
  assert.match(firstHash, /^scrypt\$16384\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(await verifyPassword(password, firstHash), true);
  assert.equal(await verifyPassword('otro-secreto-largo', firstHash), false);
});

test('malformed stored password hashes are rejected', async () => {
  await assert.rejects(
    verifyPassword('un-secreto-largo-123', 'not-a-valid-hash'),
    /formato de la contraseña almacenada/
  );
});
