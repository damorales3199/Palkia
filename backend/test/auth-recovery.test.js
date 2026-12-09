const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { test } = require('node:test');
const authService = require('../src/services/auth.service');
const authController = require('../src/api/controllers/auth.controller');
const mailerService = require('../src/services/mailer.service');
const userModel = require('../src/models/user.model');

function stub(target, key, replacement) {
  const original = target[key];
  target[key] = replacement;
  return () => {
    target[key] = original;
  };
}

function responseCapture() {
  const result = { statusCode: 200, body: null };
  return {
    result,
    response: {
      status(statusCode) {
        result.statusCode = statusCode;
        return this;
      },
      json(body) {
        result.body = body;
        return this;
      }
    }
  };
}

test('password reset emails a random token while persisting only its hash', async () => {
  let storedTokenHash;
  let deliveredEmail;
  let deliveredToken;
  const restore = [
    stub(mailerService, 'isConfigured', () => true),
    stub(userModel, 'findByEmail', async (email) => {
      assert.equal(email, 'ada@example.com');
      return { id: 8, correo: email, estado: 'activo' };
    }),
    stub(userModel, 'createPasswordResetToken', async (userId, tokenHash) => {
      assert.equal(userId, 8);
      storedTokenHash = tokenHash;
    }),
    stub(mailerService, 'sendPasswordResetEmail', async (email, token) => {
      deliveredEmail = email;
      deliveredToken = token;
    })
  ];

  try {
    await authService.requestPasswordReset('ADA@EXAMPLE.COM');
    assert.equal(deliveredEmail, 'ada@example.com');
    assert.match(deliveredToken, /^[a-f0-9]{64}$/);
    assert.equal(
      storedTokenHash,
      crypto.createHash('sha256').update(deliveredToken).digest('hex')
    );
    assert.notEqual(storedTokenHash, deliveredToken);
  } finally {
    restore.reverse().forEach((restoreStub) => restoreStub());
  }
});

test('unknown accounts do not create reset tokens or send email', async () => {
  let tokenCreated = false;
  let emailSent = false;
  const restore = [
    stub(mailerService, 'isConfigured', () => true),
    stub(userModel, 'findByEmail', async () => null),
    stub(userModel, 'createPasswordResetToken', async () => {
      tokenCreated = true;
    }),
    stub(mailerService, 'sendPasswordResetEmail', async () => {
      emailSent = true;
    })
  ];

  try {
    await authService.requestPasswordReset('ada@example.com');
    assert.equal(tokenCreated, false);
    assert.equal(emailSent, false);
  } finally {
    restore.reverse().forEach((restoreStub) => restoreStub());
  }
});

test('failed email delivery removes the unusable token and reports an explicit error', async () => {
  let createdHash;
  let deletedHash;
  const restore = [
    stub(mailerService, 'isConfigured', () => true),
    stub(userModel, 'findByEmail', async () => ({
      id: 8,
      correo: 'ada@example.com',
      estado: 'activo'
    })),
    stub(userModel, 'createPasswordResetToken', async (_userId, tokenHash) => {
      createdHash = tokenHash;
    }),
    stub(mailerService, 'sendPasswordResetEmail', async () => {
      throw new Error('SMTP unavailable');
    }),
    stub(userModel, 'deletePasswordResetToken', async (tokenHash) => {
      deletedHash = tokenHash;
    })
  ];

  try {
    await assert.rejects(
      authService.requestPasswordReset('ada@example.com'),
      (error) => error instanceof authService.PasswordResetError
        && error.statusCode === 503
    );
    assert.equal(deletedHash, createdHash);
  } finally {
    restore.reverse().forEach((restoreStub) => restoreStub());
  }
});

test('password reset hashes the new password and rejects invalid or reused tokens', async () => {
  const token = crypto.randomBytes(32).toString('hex');
  const expectedTokenHash = crypto.createHash('sha256').update(token).digest('hex');
  let consumedTokenHash;
  let savedPasswordHash;
  let allowToken = true;
  const restore = stub(userModel, 'consumePasswordResetToken', async ({ tokenHash, passwordHash }) => {
    consumedTokenHash = tokenHash;
    savedPasswordHash = passwordHash;
    return allowToken;
  });

  try {
    const result = await authService.completePasswordReset(token, 'new-long-password');
    assert.equal(result.message, 'La contraseña se actualizó. Inicia sesión nuevamente.');
    assert.equal(consumedTokenHash, expectedTokenHash);
    assert.equal(await authService.verifyPassword('new-long-password', savedPasswordHash), true);

    allowToken = false;
    await assert.rejects(
      authService.completePasswordReset(token, 'another-long-password'),
      /no es válido o ya venció/
    );
    await assert.rejects(
      authService.completePasswordReset('invalid-token', 'another-long-password'),
      /no es válido o ya venció/
    );
  } finally {
    restore();
  }
});

test('password reset request responds generically without revealing whether the account exists', async () => {
  const originalRequest = authService.requestPasswordReset;
  authService.requestPasswordReset = async () => {};
  const { response, result } = responseCapture();

  try {
    await authController.requestPasswordReset(
      { body: { email: 'ada@example.com' } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(result.statusCode, 202);
    assert.equal(
      result.body.message,
      'Si la cuenta existe y está activa, recibirás instrucciones para restablecer la contraseña.'
    );
  } finally {
    authService.requestPasswordReset = originalRequest;
  }
});

test('password reset controller reports SMTP configuration failures instead of success', async () => {
  const originalRequest = authService.requestPasswordReset;
  authService.requestPasswordReset = async () => {
    throw new authService.PasswordResetError('Configura el servicio de correo.');
  };
  const { response, result } = responseCapture();

  try {
    await authController.requestPasswordReset(
      { body: { email: 'ada@example.com' } },
      response,
      (error) => {
        throw error;
      }
    );
    assert.equal(result.statusCode, 503);
    assert.equal(result.body.message, 'Configura el servicio de correo.');
  } finally {
    authService.requestPasswordReset = originalRequest;
  }
});
