require('dotenv').config();

const sessionSecret = process.env.SESSION_SECRET;

async function startServer() {
  if (!sessionSecret || sessionSecret.includes('replace-this') || Buffer.byteLength(sessionSecret) < 32) {
    throw new Error('Configura SESSION_SECRET con al menos 32 caracteres aleatorios en backend/.env.');
  }

  const { pool } = require('./config/database');
  const app = require('./app');
  const port = Number(process.env.PORT) || 3000;

  await pool.query('SELECT 1');
  await app.locals.sessionStore.onReady();

  app.listen(port, () => {
    console.log(`Servidor listo en http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error('No se pudo iniciar el servidor:', error);
  process.exitCode = 1;
});
