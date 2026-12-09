const authService = require('../../services/auth.service');
const userModel = require('../../models/user.model');

function handleValidationError(error, res) {
  if (!(error instanceof authService.ValidationError)) {
    return false;
  }

  res.status(400).json({ message: error.message });
  return true;
}

async function createUser(req, res, next) {
  try {
    const user = await authService.createManagedAccount(req.body || {});
    res.status(201).json({ user });
  } catch (error) {
    if (handleValidationError(error, res)) {
      return;
    }
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ message: 'Ya existe una cuenta con ese correo electrónico.' });
      return;
    }
    next(error);
  }
}

async function updateUser(req, res, next) {
  const userId = Number(req.params.id);
  const roleId = Number(req.body && req.body.roleId);
  const status = req.body && req.body.status;

  if (!Number.isSafeInteger(userId) || userId < 1) {
    res.status(400).json({ message: 'El identificador de usuario no es válido.' });
    return;
  }
  if (!Number.isSafeInteger(roleId) || roleId < 1) {
    res.status(400).json({ message: 'Selecciona un rol válido.' });
    return;
  }
  if (!['activo', 'inactivo'].includes(status)) {
    res.status(400).json({ message: 'Selecciona un estado válido.' });
    return;
  }

  try {
    const user = await userModel.updateManagedUser({
      userId,
      roleId,
      status,
      actorId: req.currentUser.id
    });

    if (!user) {
      res.status(404).json({ message: 'No se encontró la cuenta indicada.' });
      return;
    }

    res.json({ user });
  } catch (error) {
    if (error instanceof userModel.UserManagementError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    next(error);
  }
}

module.exports = { createUser, updateUser };
