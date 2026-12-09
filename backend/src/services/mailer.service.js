const nodemailer = require('nodemailer');

function getConfiguration() {
  const host = process.env.SMTP_HOST && process.env.SMTP_HOST.trim();
  const port = Number(process.env.SMTP_PORT);
  const from = process.env.SMTP_FROM && process.env.SMTP_FROM.trim();
  const baseUrl = process.env.APP_BASE_URL && process.env.APP_BASE_URL.trim().replace(/\/+$/, '');
  const secureSetting = process.env.SMTP_SECURE || 'false';
  const username = process.env.SMTP_USER && process.env.SMTP_USER.trim();
  const password = process.env.SMTP_PASSWORD;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !from || !baseUrl) {
    return null;
  }
  if (!['true', 'false'].includes(secureSetting.toLowerCase())) {
    return null;
  }
  if (Boolean(username) !== Boolean(password)) {
    return null;
  }

  let parsedBaseUrl;
  try {
    parsedBaseUrl = new URL(baseUrl);
  } catch {
    return null;
  }
  if (
    !['http:', 'https:'].includes(parsedBaseUrl.protocol)
    || parsedBaseUrl.username
    || parsedBaseUrl.password
    || parsedBaseUrl.pathname !== '/'
    || parsedBaseUrl.search
    || parsedBaseUrl.hash
    || (process.env.NODE_ENV === 'production' && parsedBaseUrl.protocol !== 'https:')
  ) {
    return null;
  }

  return {
    host,
    port,
    from,
    baseUrl,
    secure: secureSetting.toLowerCase() === 'true',
    auth: username ? { user: username, pass: password } : undefined
  };
}

function isConfigured() {
  return getConfiguration() !== null;
}

async function sendPasswordResetEmail(email, token) {
  const configuration = getConfiguration();
  if (!configuration) {
    throw new Error('Configura SMTP y APP_BASE_URL para habilitar la recuperación de contraseña.');
  }

  const transporter = nodemailer.createTransport({
    host: configuration.host,
    port: configuration.port,
    secure: configuration.secure,
    requireTLS: !configuration.secure,
    auth: configuration.auth
  });
  const resetLink = `${configuration.baseUrl}/#reset=${encodeURIComponent(token)}`;

  await transporter.sendMail({
    from: configuration.from,
    to: email,
    subject: 'Restablece tu contraseña de Palkia Unova',
    text: `Solicitaste restablecer tu contraseña. Abre este enlace válido por 30 minutos: ${resetLink}\n\nSi no solicitaste el cambio, ignora este correo.`,
    html: `<p>Solicitaste restablecer tu contraseña de Palkia Unova.</p><p><a href="${resetLink}">Crear una contraseña nueva</a></p><p>El enlace vence en 30 minutos. Si no solicitaste el cambio, ignora este correo.</p>`
  });
}

module.exports = { isConfigured, sendPasswordResetEmail };
