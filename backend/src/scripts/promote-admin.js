require('dotenv').config();

const { pool } = require('../config/database');

async function promoteAdmin(emailValue) {
  const email = typeof emailValue === 'string' ? emailValue.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Indica un correo válido de una cuenta ya registrada.');
  }

  const [users] = await pool.execute(
    'SELECT id, nombre FROM usuarios WHERE LOWER(correo) = ? LIMIT 2',
    [email]
  );
  if (users.length !== 1) {
    throw new Error(users.length ? 'El correo coincide con más de una cuenta.' : 'No existe una cuenta con ese correo.');
  }

  const [roles] = await pool.execute(
    "SELECT id FROM roles WHERE LOWER(nombre) = 'administrador' LIMIT 1"
  );
  if (!roles[0]) {
    throw new Error('No existe el rol administrador; ejecuta la migración 002-role-permissions.sql.');
  }

  await pool.execute('UPDATE usuarios SET rol_id = ? WHERE id = ?', [roles[0].id, users[0].id]);
  console.log(`La cuenta ${users[0].nombre} (${email}) ahora tiene el rol administrador.`);
}

promoteAdmin(process.argv[2])
  .catch((error) => {
    console.error(`No se pudo asignar el rol administrador: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
