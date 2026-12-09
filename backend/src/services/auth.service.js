const crypto = require('node:crypto');
const { promisify } = require('node:util');
const validator = require('validator');
const userModel = require('../models/user.model');
const { getRoleConfig } = require('../config/role-config');
const mailerService = require('./mailer.service');

const scrypt = promisify(crypto.scrypt);
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const SALT_BYTES = 16;
const KEY_BYTES = 64;
const DOCUMENT_TYPES = new Set(['national-id', 'foreign-resident', 'passport', 'other']);

class ValidationError extends Error {}

class PasswordResetError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PasswordResetError';
    this.statusCode = 503;
  }
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const key = await scrypt(password, salt, KEY_BYTES, SCRYPT_OPTIONS);

  return `scrypt$16384$8$1$${salt.toString('hex')}$${key.toString('hex')}`;
}

async function verifyPassword(password, storedHash) {
  const parts = storedHash.split('$');

  if (
    parts.length !== 6
    || parts[0] !== 'scrypt'
    || parts[1] !== '16384'
    || parts[2] !== '8'
    || parts[3] !== '1'
    || !/^[a-f0-9]{32}$/i.test(parts[4])
    || !/^[a-f0-9]{128}$/i.test(parts[5])
  ) {
    throw new Error('El formato de la contraseña almacenada no es válido.');
  }

  const salt = Buffer.from(parts[4], 'hex');
  const expectedKey = Buffer.from(parts[5], 'hex');
  const actualKey = await scrypt(password, salt, KEY_BYTES, SCRYPT_OPTIONS);

  return crypto.timingSafeEqual(expectedKey, actualKey);
}

function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw new ValidationError('Ingresa un correo electrónico válido.');
  }

  const email = value.trim().toLowerCase();
  if (email.length > 254 || !validator.isEmail(email)) {
    throw new ValidationError('Ingresa un correo electrónico válido.');
  }

  return email;
}

function validatePassword(value, { isLogin = false } = {}) {
  if (isLogin) {
    if (typeof value !== 'string' || value.length < 1 || value.length > 128) {
      throw new ValidationError('Ingresa tu contraseña.');
    }
    return value;
  }

  if (typeof value !== 'string' || value.length < 8 || value.length > 64) {
    throw new ValidationError('La contraseña debe tener entre 8 y 64 caracteres.');
  }

  return value;
}

function normalizePhone(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/[\s\-()+]/g, '');
}

function validateFullName(value) {
  const name = typeof value === 'string'
    ? value.trim().replace(/\s+/g, ' ')
    : '';
  if (name.length < 2 || name.length > 80) {
    throw new ValidationError('El nombre completo debe tener entre 2 y 80 caracteres.');
  }

  return name;
}

async function registerAccount(input) {
  const name = validateFullName(input.fullName);
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  const documentType = input.documentType;
  const password = validatePassword(input.password);

  if (!/^[0-9]{7,15}$/.test(phone)) {
    throw new ValidationError('El teléfono debe contener entre 7 y 15 dígitos.');
  }
  if (typeof documentType !== 'string' || !DOCUMENT_TYPES.has(documentType)) {
    throw new ValidationError('Selecciona un tipo de documento válido.');
  }

  const passwordHash = await hashPassword(password);
  const user = await userModel.create({ name, email, phone, documentType, passwordHash });
  const roleConfig = getRoleConfig(user.role);

  return { ...user, dashboardUrl: roleConfig ? roleConfig.home : '/' };
}

async function createManagedAccount(input) {
  const name = validateFullName(input.fullName);
  const email = normalizeEmail(input.email);
  const password = validatePassword(input.password);
  const roleName = typeof input.role === 'string' ? input.role.trim().toLowerCase() : '';
  const roleConfig = getRoleConfig(roleName);

  if (!roleConfig) {
    throw new ValidationError('Selecciona un rol válido.');
  }

  const rawPhone = input.phone === '' || input.phone === undefined ? null : normalizePhone(input.phone);
  if (rawPhone !== null && !/^[0-9]{7,15}$/.test(rawPhone)) {
    throw new ValidationError('El teléfono debe contener entre 7 y 15 dígitos.');
  }
  const phone = rawPhone;

  const documentType = input.documentType === '' || input.documentType === undefined
    ? null
    : input.documentType;
  if (documentType !== null && (typeof documentType !== 'string' || !DOCUMENT_TYPES.has(documentType))) {
    throw new ValidationError('Selecciona un tipo de documento válido.');
  }

  const passwordHash = await hashPassword(password);
  const user = await userModel.createManagedUser({
    name,
    email,
    phone,
    documentType,
    passwordHash,
    roleName
  });

  return { ...user, dashboardUrl: roleConfig.home };
}

async function authenticate(emailValue, passwordValue) {
  const email = normalizeEmail(emailValue);
  const password = validatePassword(passwordValue, { isLogin: true });
  const user = await userModel.findByEmail(email);

  if (!user || user.estado !== 'activo') {
    return null;
  }

  if (!await verifyPassword(password, user.contrasena)) {
    return null;
  }

  const userDetails = {
    id: user.id,
    name: user.nombre,
    email: user.correo,
    role: user.rol,
    authVersion: Number(user.auth_version)
  };
  const roleConfig = getRoleConfig(user.rol);

  return {
    ...userDetails,
    dashboardUrl: roleConfig ? roleConfig.home : '/'
  };
}

async function requestPasswordReset(emailValue) {
  const email = normalizeEmail(emailValue);
  if (!mailerService.isConfigured()) {
    throw new PasswordResetError('La recuperación por correo no está configurada. Define SMTP y APP_BASE_URL en backend/.env.');
  }

  const user = await userModel.findByEmail(email);
  if (!user || user.estado !== 'activo') {
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await userModel.createPasswordResetToken(user.id, tokenHash);

  try {
    await mailerService.sendPasswordResetEmail(email, token);
  } catch {
    await userModel.deletePasswordResetToken(tokenHash);
    throw new PasswordResetError('No se pudo enviar el correo de recuperación. Inténtalo más tarde.');
  }
}

async function completePasswordReset(tokenValue, passwordValue) {
  if (typeof tokenValue !== 'string' || !/^[a-f0-9]{64}$/.test(tokenValue)) {
    throw new ValidationError('El enlace de recuperación no es válido o ya venció.');
  }
  const password = validatePassword(passwordValue);
  const tokenHash = crypto.createHash('sha256').update(tokenValue).digest('hex');
  const passwordHash = await hashPassword(password);
  const updated = await userModel.consumePasswordResetToken({ tokenHash, passwordHash });

  if (!updated) {
    throw new ValidationError('El enlace de recuperación no es válido o ya venció.');
  }

  return { message: 'La contraseña se actualizó. Inicia sesión nuevamente.' };
}

module.exports = {
  ValidationError,
  PasswordResetError,
  registerAccount,
  createManagedAccount,
  authenticate,
  hashPassword,
  verifyPassword,
  normalizeEmail,
  validatePassword,
  requestPasswordReset,
  completePasswordReset
};
