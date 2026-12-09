const userModel = require('../models/user.model');
const { getRoleConfig } = require('../config/role-config');
const { ensureCsrfToken } = require('./csrf');

function destroySession(req, res, next, redirectTo) {
  req.session.destroy((error) => {
    if (error) {
      next(error);
      return;
    }

    res.clearCookie('palkia.sid', { path: '/' });
    res.redirect(redirectTo);
  });
}

function resolveUser(req, res, next) {
  if (!req.session.user) {
    res.redirect('/?login=required');
    return;
  }

  userModel.findById(req.session.user.id)
    .then((user) => {
      const roleConfig = user ? getRoleConfig(user.rol) : null;

      if (
        !user
        || user.estado !== 'activo'
        || !roleConfig
        || Number(req.session.user.authVersion) !== Number(user.auth_version)
      ) {
        destroySession(req, res, next, '/?login=required');
        return;
      }

      const currentUser = {
        id: user.id,
        name: user.nombre,
        email: user.correo,
        role: user.rol,
        roleId: user.rol_id,
        authVersion: Number(user.auth_version),
        roleLabel: roleConfig.label,
        dashboardUrl: roleConfig.home
      };

      req.currentUser = currentUser;
      req.session.user = currentUser;
      res.locals.currentUser = currentUser;
      res.locals.csrfToken = ensureCsrfToken(req);
      res.locals.currentUrl = req.path;
      res.locals.navItems = roleConfig.permissions;
      res.locals.roleLabel = roleConfig.label;
      next();
    })
    .catch(next);
}

function requirePermission(permission) {
  return function checkPermission(req, res, next) {
    userModel.hasPermission(req.currentUser.roleId, permission)
      .then((allowed) => {
        if (allowed) {
          next();
          return;
        }

        res.status(403).render('dashboard/forbidden', {
          title: 'Acceso restringido | Palkia Unova'
        });
      })
      .catch(next);
  };
}

module.exports = { resolveUser, requirePermission };
