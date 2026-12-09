const authService = require('../../services/auth.service');
const userModel = require('../../models/user.model');

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });
}

async function establishSession(req, user) {
  await regenerateSession(req);
  req.session.user = user;
  await saveSession(req);
}

function handleValidationError(error, res) {
  if (!(error instanceof authService.ValidationError)) {
    return false;
  }

  res.status(400).json({ message: error.message });
  return true;
}

async function register(req, res, next) {
  try {
    const user = await authService.registerAccount(req.body || {});
    await establishSession(req, user);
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

async function login(req, res, next) {
  try {
    const user = await authService.authenticate(
      req.body && req.body.email,
      req.body && req.body.password
    );

    if (!user) {
      res.status(401).json({ message: 'El correo o la contraseña no son correctos.' });
      return;
    }

    await establishSession(req, user);
    res.json({ user });
  } catch (error) {
    if (handleValidationError(error, res)) {
      return;
    }
    next(error);
  }
}

async function requestPasswordReset(req, res, next) {
  try {
    await authService.requestPasswordReset(req.body && req.body.email);
    res.status(202).json({
      message: 'Si la cuenta existe y está activa, recibirás instrucciones para restablecer la contraseña.'
    });
  } catch (error) {
    if (handleValidationError(error, res)) {
      return;
    }
    if (error instanceof authService.PasswordResetError) {
      res.status(error.statusCode).json({ message: error.message });
      return;
    }
    next(error);
  }
}

async function completePasswordReset(req, res, next) {
  try {
    const result = await authService.completePasswordReset(
      req.body && req.body.token,
      req.body && req.body.password
    );
    res.json(result);
  } catch (error) {
    if (handleValidationError(error, res)) {
      return;
    }
    next(error);
  }
}

function currentUser(req, res, next) {
  const sessionUser = req.session.user;
  if (!sessionUser) {
    res.json({ user: null });
    return;
  }

  userModel.findById(sessionUser.id)
    .then((user) => {
      if (
        user
        && user.estado === 'activo'
        && Number(user.auth_version) === Number(sessionUser.authVersion)
      ) {
        res.json({ user: sessionUser });
        return;
      }

      req.session.destroy((error) => {
        if (error) {
          next(error);
          return;
        }
        res.clearCookie('palkia.sid', { path: '/' });
        res.json({ user: null });
      });
    })
    .catch(next);
}

function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) {
      next(error);
      return;
    }

    res.clearCookie('palkia.sid', { path: '/' });
    res.json({ message: 'Has cerrado sesión.' });
  });
}

module.exports = {
  register,
  login,
  requestPasswordReset,
  completePasswordReset,
  currentUser,
  logout
};
