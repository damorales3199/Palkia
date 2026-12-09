const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/auth.controller');
const adminController = require('../controllers/admin.controller');
const operationsController = require('../controllers/operations.controller');
const { csrfProtection } = require('../../middleware/csrf');
const { resolveUser, requirePermission } = require('../../middleware/resolve-user');

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.' }
});
const passwordResetRequestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Se alcanzó el límite de solicitudes de recuperación. Inténtalo más tarde.' }
});
const passwordResetCompleteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Se alcanzó el límite de intentos de restablecimiento. Inténtalo más tarde.' }
});

router.use(csrfProtection);

router.post('/auth/register', authLimiter, authController.register);
router.post('/auth/login', authLimiter, authController.login);
router.post('/auth/password-reset/request', passwordResetRequestLimiter, authController.requestPasswordReset);
router.post('/auth/password-reset/complete', passwordResetCompleteLimiter, authController.completePasswordReset);
router.get('/auth/me', authController.currentUser);
router.post('/auth/logout', authController.logout);
router.get('/public/occupancy', operationsController.getPublicOccupancy);
router.get('/spaces/map', resolveUser, operationsController.getSpacesMap);
router.post(
  '/admin/users',
  resolveUser,
  requirePermission('administrador.usuarios'),
  adminController.createUser
);
router.patch(
  '/admin/users/:id',
  resolveUser,
  requirePermission('administrador.usuarios'),
  adminController.updateUser
);
router.post(
  '/client/vehicles',
  resolveUser,
  requirePermission('cliente.vehiculos'),
  operationsController.createVehicle
);
router.delete(
  '/client/vehicles/:id',
  resolveUser,
  requirePermission('cliente.vehiculos'),
  operationsController.deleteVehicle
);
router.post(
  '/client/reservations',
  resolveUser,
  requirePermission('cliente.reservas'),
  operationsController.createReservation
);
router.patch(
  '/client/reservations/:id/cancel',
  resolveUser,
  requirePermission('cliente.reservas'),
  operationsController.cancelReservation
);
router.post(
  '/operator/access',
  resolveUser,
  requirePermission('operador.accesos'),
  operationsController.checkIn
);
router.post(
  '/operator/access/:id/checkout',
  resolveUser,
  requirePermission('operador.accesos'),
  operationsController.checkOut
);
router.post(
  '/vigilante/incidents',
  resolveUser,
  requirePermission('vigilante.incidentes'),
  operationsController.createIncident
);
router.post(
  '/admin/tariffs',
  resolveUser,
  requirePermission('administrador.tarifas'),
  operationsController.createTariff
);
router.post(
  '/admin/parking',
  resolveUser,
  requirePermission('administrador.parqueaderos'),
  operationsController.createParking
);

module.exports = router;
