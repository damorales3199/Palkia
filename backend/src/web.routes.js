const express = require('express');
const dashboardController = require('./controllers/dashboard.controller');
const { resolveUser, requirePermission } = require('./middleware/resolve-user');
const { roles, getRoleConfig } = require('./config/role-config');
const { rolePreviews, sectionPreviews } = require('./config/role-preview');
const { ensureCsrfToken } = require('./middleware/csrf');

const router = express.Router();
const previewRoles = Object.fromEntries(
  Object.entries(roles).filter(([roleName]) => roleName !== 'supervisor')
);

router.get('/', (req, res) => {
  res.render('pages/home', {
    title: 'Palkia Unova | Parqueadero Inteligente',
    description: 'Un parqueadero para autos y motos, con servicios de reserva, control de accesos, roles y tarifas claras.',
    activePage: 'home',
    roles,
    csrfToken: ensureCsrfToken(req)
  });
});

router.get('/empresa', (req, res) => {
  res.render('pages/company', {
    title: 'Nuestra empresa | Palkia Unova',
    description: 'Conoce la propuesta, los principios y la forma de trabajo de Palkia Unova.',
    activePage: 'company',
    roles,
    csrfToken: ensureCsrfToken(req)
  });
});

router.get('/servicios', (req, res) => {
  res.render('pages/services', {
    title: 'Servicios de parqueadero | Palkia Unova',
    description: 'Conoce las opciones de estacionamiento, reservas, control de accesos y cobro por hora.',
    activePage: 'services',
    roles,
    csrfToken: ensureCsrfToken(req)
  });
});

function renderRolePreview(req, res, roleName, sectionName) {
  const roleConfig = getRoleConfig(roleName);
  if (!previewRoles[roleName] || !roleConfig || !rolePreviews[roleName]) {
    res.redirect('/roles/cliente');
    return;
  }

  const section = roleConfig.permissions.find((item) => item.key.endsWith(`.${sectionName}`));
  if (!section) {
    res.redirect(`/roles/${roleName}`);
    return;
  }

  const sectionPreview = sectionName === 'dashboard' ? null : sectionPreviews[sectionName];
  if (sectionName !== 'dashboard' && !sectionPreview) {
    res.redirect(`/roles/${roleName}`);
    return;
  }

  res.render('pages/roles', {
    title: `${section.label} | ${roleConfig.label} · Palkia Unova`,
    description: `Vista de demostración del módulo ${section.label} para ${roleConfig.label}.`,
    activePage: 'roles',
    roles,
    previewRoles,
    activeRole: roleName,
    rolePreview: rolePreviews[roleName],
    navItems: roleConfig.permissions.map((item) => ({
      ...item,
      section: item.key.split('.').pop(),
      previewPath: `/roles/${roleName}/${item.key.split('.').pop()}`
    })),
    activeSection: sectionName,
    activeItem: section,
    sectionPreview,
    csrfToken: ensureCsrfToken(req)
  });
}

router.get('/roles', (_req, res) => {
  res.redirect('/roles/cliente');
});

router.get('/roles/:role', (req, res) => {
  const roleName = req.params.role.toLowerCase();
  renderRolePreview(req, res, roleName, 'dashboard');
});

router.get('/roles/:role/:section', (req, res) => {
  const roleName = req.params.role.toLowerCase();
  renderRolePreview(req, res, roleName, req.params.section.toLowerCase());
});

router.get('/dashboard', resolveUser, (req, res) => {
  const roleConfig = getRoleConfig(req.currentUser.role);
  res.redirect(roleConfig.home);
});

const overviewRoutes = [
  ['/cliente', 'cliente.dashboard', 'cliente'],
  ['/operador', 'operador.dashboard', 'operador'],
  ['/vigilante', 'vigilante.dashboard', 'vigilante'],
  ['/supervisor', 'supervisor.dashboard', 'supervisor'],
  ['/administrador', 'administrador.dashboard', 'administrador']
];

overviewRoutes.forEach(([path, permission, role]) => {
  router.get(path, resolveUser, requirePermission(permission), dashboardController.overview(role));
});

const tableRoutes = [
  ['/cliente/perfil', 'cliente.perfil', 'profile'],
  ['/cliente/vehiculos', 'cliente.vehiculos', 'vehicles'],
  ['/cliente/reservas', 'cliente.reservas', 'reservations'],
  ['/cliente/historial', 'cliente.historial', 'history'],
  ['/operador/accesos', 'operador.accesos', 'access'],
  ['/operador/espacios', 'operador.espacios', 'spaces'],
  ['/operador/facturas', 'operador.facturas', 'invoices'],
  ['/vigilante/accesos', 'vigilante.accesos', 'access'],
  ['/vigilante/espacios', 'vigilante.espacios', 'spaces'],
  ['/vigilante/incidentes', 'vigilante.incidentes', 'incidents'],
  ['/supervisor/operacion', 'supervisor.operacion', 'access'],
  ['/supervisor/reportes', 'supervisor.reportes', 'reports'],
  ['/supervisor/equipo', 'supervisor.equipo', 'team'],
  ['/administrador/usuarios', 'administrador.usuarios', 'users'],
  ['/administrador/roles', 'administrador.roles', 'roles'],
  ['/administrador/tarifas', 'administrador.tarifas', 'tariffs'],
  ['/administrador/parqueaderos', 'administrador.parqueaderos', 'parking'],
  ['/administrador/reportes', 'administrador.reportes', 'reports']
];

tableRoutes.forEach(([path, permission, resource]) => {
  router.get(path, resolveUser, requirePermission(permission), dashboardController.tablePage(resource));
});

module.exports = router;
