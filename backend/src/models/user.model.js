const { pool } = require('../config/database');

class UserManagementError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'UserManagementError';
    this.statusCode = statusCode;
  }
}

async function findByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT
       usuarios.id,
       usuarios.nombre,
       usuarios.correo,
       usuarios.contrasena,
       usuarios.estado,
       usuarios.auth_version,
       roles.nombre AS rol
     FROM usuarios
     LEFT JOIN roles ON roles.id = usuarios.rol_id
     WHERE usuarios.correo = ?
     LIMIT 1`,
    [email]
  );

  return rows[0] || null;
}

async function findById(id) {
  const [rows] = await pool.execute(
    `SELECT
       usuarios.id,
       usuarios.nombre,
       usuarios.correo,
       usuarios.estado,
       usuarios.auth_version,
       roles.id AS rol_id,
       roles.nombre AS rol
     FROM usuarios
     LEFT JOIN roles ON roles.id = usuarios.rol_id
     WHERE usuarios.id = ?
     LIMIT 1`,
    [id]
  );

  return rows[0] || null;
}

async function hasPermission(roleId, permission) {
  const [rows] = await pool.execute(
    `SELECT 1
     FROM roles_permisos
     JOIN permisos ON permisos.id = roles_permisos.permiso_id
     WHERE roles_permisos.rol_id = ? AND permisos.nombre = ?
     LIMIT 1`,
    [roleId, permission]
  );

  return rows.length > 0;
}

async function create({ name, email, phone, documentType, passwordHash }) {
  const [roles] = await pool.execute(
    'SELECT id FROM roles WHERE LOWER(nombre) = ? LIMIT 1',
    ['cliente']
  );

  if (!roles[0]) {
    throw new Error('No existe el rol cliente; ejecuta la migración de autenticación.');
  }

  const [result] = await pool.execute(
    `INSERT INTO usuarios
       (nombre, correo, contrasena, estado, rol_id, telefono, tipo_documento)
     VALUES (?, ?, ?, 'activo', ?, ?, ?)`,
    [name, email, passwordHash, roles[0].id, phone, documentType]
  );

  return {
    id: result.insertId,
    name,
    email,
    role: 'cliente',
    authVersion: 0
  };
}

async function listRoles() {
  const [rows] = await pool.execute(
    'SELECT id, nombre FROM roles ORDER BY nombre'
  );

  return rows;
}

async function createManagedUser({ name, email, phone, documentType, passwordHash, roleName }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [roles] = await connection.execute(
      'SELECT id FROM roles WHERE LOWER(nombre) = ? LIMIT 1 FOR UPDATE',
      [roleName]
    );

    if (!roles[0]) {
      throw new UserManagementError('El rol seleccionado ya no está disponible.', 400);
    }

    const [result] = await connection.execute(
      `INSERT INTO usuarios
         (nombre, correo, contrasena, estado, rol_id, telefono, tipo_documento)
       VALUES (?, ?, ?, 'activo', ?, ?, ?)`,
      [name, email, passwordHash, roles[0].id, phone, documentType]
    );

    await connection.commit();
    return {
      id: result.insertId,
      name,
      email,
      role: roleName,
      status: 'activo',
      authVersion: 0
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function updateManagedUser({ userId, roleId, status, actorId }) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [adminRoles] = await connection.execute(
      "SELECT id FROM roles WHERE LOWER(nombre) = 'administrador' LIMIT 1 FOR UPDATE"
    );
    const adminRoleId = adminRoles[0] ? Number(adminRoles[0].id) : null;

    const [users] = await connection.execute(
      'SELECT id, rol_id, estado FROM usuarios WHERE id = ? LIMIT 1 FOR UPDATE',
      [userId]
    );
    const user = users[0];
    if (!user) {
      await connection.rollback();
      return null;
    }

    const [roles] = await connection.execute(
      'SELECT id FROM roles WHERE id = ? LIMIT 1',
      [roleId]
    );
    if (!roles[0]) {
      throw new UserManagementError('Selecciona un rol válido.', 400);
    }

    const currentRoleId = Number(user.rol_id);
    const nextRoleId = Number(roles[0].id);
    const userIdNumber = Number(user.id);
    if (
      userIdNumber === Number(actorId)
      && (currentRoleId !== nextRoleId || user.estado !== status)
    ) {
      throw new UserManagementError('No puedes cambiar tu propio rol o estado.', 409);
    }

    if (
      adminRoleId !== null
      && currentRoleId === adminRoleId
      && user.estado === 'activo'
      && (nextRoleId !== adminRoleId || status !== 'activo')
    ) {
      const [activeAdmins] = await connection.execute(
        "SELECT id FROM usuarios WHERE rol_id = ? AND estado = 'activo' FOR UPDATE",
        [adminRoleId]
      );
      if (activeAdmins.length <= 1) {
        throw new UserManagementError('No se puede desactivar o degradar al último administrador activo.', 409);
      }
    }

    await connection.execute(
      'UPDATE usuarios SET rol_id = ?, estado = ? WHERE id = ?',
      [nextRoleId, status, userId]
    );
    await connection.commit();

    return { id: userIdNumber, roleId: nextRoleId, status };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function createPasswordResetToken(userId, tokenHash) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      'DELETE FROM password_reset_tokens WHERE usuario_id = ?',
      [userId]
    );
    await connection.execute(
      `INSERT INTO password_reset_tokens (usuario_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE))`,
      [userId, tokenHash]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function deletePasswordResetToken(tokenHash) {
  await pool.execute(
    'DELETE FROM password_reset_tokens WHERE token_hash = ?',
    [tokenHash]
  );
}

async function consumePasswordResetToken({ tokenHash, passwordHash }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [tokens] = await connection.execute(
      `SELECT password_reset_tokens.id, password_reset_tokens.usuario_id
       FROM password_reset_tokens
       JOIN usuarios ON usuarios.id = password_reset_tokens.usuario_id
       WHERE password_reset_tokens.token_hash = ?
         AND password_reset_tokens.expires_at > CURRENT_TIMESTAMP
         AND usuarios.estado = 'activo'
       LIMIT 1 FOR UPDATE`,
      [tokenHash]
    );
    const token = tokens[0];
    if (!token) {
      await connection.rollback();
      return false;
    }

    const [result] = await connection.execute(
      `UPDATE usuarios
       SET contrasena = ?, auth_version = auth_version + 1
       WHERE id = ? AND estado = 'activo'`,
      [passwordHash, token.usuario_id]
    );
    if (result.affectedRows !== 1) {
      throw new Error('No se pudo actualizar la contraseña de la cuenta.');
    }

    await connection.execute(
      'DELETE FROM password_reset_tokens WHERE usuario_id = ?',
      [token.usuario_id]
    );
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  UserManagementError,
  findByEmail,
  findById,
  hasPermission,
  create,
  listRoles,
  createManagedUser,
  updateManagedUser,
  createPasswordResetToken,
  deletePasswordResetToken,
  consumePasswordResetToken
};
