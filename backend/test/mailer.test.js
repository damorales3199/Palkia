const assert = require('node:assert/strict');
const { test } = require('node:test');
const nodemailer = require('nodemailer');
const mailerService = require('../src/services/mailer.service');

const configKeys = [
  'APP_BASE_URL',
  'NODE_ENV',
  'SMTP_FROM',
  'SMTP_HOST',
  'SMTP_PASSWORD',
  'SMTP_PORT',
  'SMTP_SECURE',
  'SMTP_USER'
];

function setConfiguration(overrides = {}) {
  const previous = Object.fromEntries(configKeys.map((key) => [key, process.env[key]]));
  const configuration = {
    APP_BASE_URL: 'https://palkia.example',
    NODE_ENV: 'test',
    SMTP_FROM: 'Palkia <no-reply@palkia.example>',
    SMTP_HOST: 'smtp.example',
    SMTP_PASSWORD: 'smtp-secret',
    SMTP_PORT: '465',
    SMTP_SECURE: 'true',
    SMTP_USER: 'smtp-user',
    ...overrides
  };
  Object.entries(configuration).forEach(([key, value]) => {
    process.env[key] = value;
  });

  return () => {
    configKeys.forEach((key) => {
      if (previous[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previous[key];
      }
    });
  };
}

test('mail configuration requires HTTPS in production and rejects URL credentials', () => {
  const restore = setConfiguration({
    APP_BASE_URL: 'http://palkia.example',
    NODE_ENV: 'production'
  });
  try {
    assert.equal(mailerService.isConfigured(), false);
    process.env.APP_BASE_URL = 'https://user:password@palkia.example';
    assert.equal(mailerService.isConfigured(), false);
    process.env.APP_BASE_URL = 'https://palkia.example';
    assert.equal(mailerService.isConfigured(), true);
  } finally {
    restore();
  }
});

test('password reset email uses the configured secure SMTP transport', async () => {
  const restoreConfiguration = setConfiguration();
  const originalCreateTransport = nodemailer.createTransport;
  let transportOptions;
  let sentMessage;
  nodemailer.createTransport = (options) => {
    transportOptions = options;
    return {
      sendMail: async (message) => {
        sentMessage = message;
      }
    };
  };

  try {
    await mailerService.sendPasswordResetEmail('ada@example.com', 'a'.repeat(64));
    assert.equal(transportOptions.host, 'smtp.example');
    assert.equal(transportOptions.port, 465);
    assert.equal(transportOptions.secure, true);
    assert.equal(transportOptions.requireTLS, false);
    assert.equal(sentMessage.to, 'ada@example.com');
    assert.match(sentMessage.text, /https:\/\/palkia\.example\/#reset=a{64}/);
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    restoreConfiguration();
  }
});
