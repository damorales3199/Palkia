const assert = require('node:assert/strict');
const { test } = require('node:test');
const authService = require('../src/services/auth.service');
const userModel = require('../src/models/user.model');

test('managed account creation normalizes fields and stores only a password hash', async () => {
  const originalCreate = userModel.createManagedUser;
  let createdInput;
  userModel.createManagedUser = async (input) => {
    createdInput = input;
    return {
      id: 12,
      name: input.name,
      email: input.email,
      role: input.roleName,
      status: 'activo'
    };
  };

  try {
    const user = await authService.createManagedAccount({
      fullName: '  Ada   Lovelace ',
      email: 'ADA@EXAMPLE.COM',
      password: 'a-long-secure-password',
      role: 'OPERADOR',
      phone: '300 123 4567',
      documentType: 'national-id'
    });

    assert.equal(createdInput.name, 'Ada Lovelace');
    assert.equal(createdInput.email, 'ada@example.com');
    assert.equal(createdInput.phone, '3001234567');
    assert.equal(createdInput.documentType, 'national-id');
    assert.equal(createdInput.roleName, 'operador');
    assert.equal(await authService.verifyPassword('a-long-secure-password', createdInput.passwordHash), true);
    assert.equal(Object.hasOwn(user, 'password'), false);
    assert.equal(user.dashboardUrl, '/operador');
  } finally {
    userModel.createManagedUser = originalCreate;
  }
});

test('managed account creation rejects an unknown role before writing to the database', async () => {
  const originalCreate = userModel.createManagedUser;
  let createCalled = false;
  userModel.createManagedUser = async () => {
    createCalled = true;
  };

  try {
    await assert.rejects(
      authService.createManagedAccount({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'a-long-secure-password',
        role: 'superuser'
      }),
      /Selecciona un rol válido/
    );
    assert.equal(createCalled, false);
  } finally {
    userModel.createManagedUser = originalCreate;
  }
});

test('managed account creation requires a valid mobile number and identity document type', async () => {
  const originalCreate = userModel.createManagedUser;
  let createCalled = false;
  userModel.createManagedUser = async () => { createCalled = true; };

  try {
    await assert.rejects(
      authService.createManagedAccount({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'a-long-secure-password',
        role: 'operador',
        phone: '',
        documentType: ''
      }),
      /celular debe contener/
    );
    assert.equal(createCalled, false);

    await assert.rejects(
      authService.createManagedAccount({
        fullName: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'a-long-secure-password',
        role: 'operador',
        phone: '3001234567',
        documentType: 'passport'
      }),
      /cédula de ciudadanía o cédula de extranjería/
    );
    assert.equal(createCalled, false);
  } finally {
    userModel.createManagedUser = originalCreate;
  }
});
