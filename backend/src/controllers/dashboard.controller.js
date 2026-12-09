const portalModel = require('../models/portal.model');
const userModel = require('../models/user.model');
const operationsModel = require('../models/operations.model');
const { getRoleConfig } = require('../config/role-config');

const overviewCopy = {
  cliente: {
    title: 'Tu espacio personal',
    description: 'Consulta tus vehículos, reservas y visitas a Palkia Unova.'
  },
  operador: {
    title: 'Centro de operaciones',
    description: 'Revisa accesos, disponibilidad de espacios y facturación.'
  },
  vigilante: {
    title: 'Control de seguridad',
    description: 'Supervisa accesos, espacios e incidentes del parqueadero.'
  },
  supervisor: {
    title: 'Vista de supervisión',
    description: 'Monitorea la operación, el equipo y los indicadores del servicio.'
  },
  administrador: {
    title: 'Administración del parqueadero',
    description: 'Gestiona usuarios, permisos, tarifas e infraestructura.'
  }
};

const tablePages = {
  profile: {
    title: 'Mi perfil',
    description: 'Información asociada a tu cuenta.',
    emptyMessage: 'No se encontró la información del perfil.',
    columns: [{ key: 'campo', label: 'Dato' }, { key: 'valor', label: 'Información' }]
  },
  vehicles: {
    title: 'Mis vehículos',
    description: 'Vehículos registrados en tu cuenta con marca y modelo.',
    emptyMessage: 'Todavía no tienes vehículos registrados.',
    columns: [
      { key: 'placa', label: 'Placa' },
      { key: 'marca', label: 'Marca' },
      { key: 'modelo', label: 'Modelo' },
      { key: 'tipo', label: 'Tipo' },
      { key: 'estado', label: 'Estado' }
    ]
  },
  reservations: {
    title: 'Mis reservas',
    description: 'Consulta el estado y horario de tus reservas.',
    emptyMessage: 'No tienes reservas registradas.',
    columns: [
      { key: 'fecha', label: 'Fecha y hora' },
      { key: 'placa', label: 'Vehículo' },
      { key: 'parqueadero', label: 'Parqueadero' },
      { key: 'espacio', label: 'Espacio' },
      { key: 'estado', label: 'Estado' }
    ]
  },
  history: {
    title: 'Historial de estacionamientos',
    description: 'Tus entradas, salidas y facturas asociadas.',
    emptyMessage: 'Aún no tienes movimientos de estacionamiento.',
    columns: [
      { key: 'entrada', label: 'Entrada' },
      { key: 'salida', label: 'Salida' },
      { key: 'placa', label: 'Placa' },
      { key: 'total', label: 'Total' },
      { key: 'pago', label: 'Pago' }
    ]
  },
  access: {
    title: 'Ingresos y salidas',
    description: 'Registro operativo de movimientos de vehículos.',
    emptyMessage: 'No hay movimientos registrados.',
    columns: [
      { key: 'movimiento', label: 'N.º' },
      { key: 'placa', label: 'Placa' },
      { key: 'tipo', label: 'Vehículo' },
      { key: 'parqueadero', label: 'Parqueadero' },
      { key: 'espacio', label: 'Espacio' },
      { key: 'entrada', label: 'Entrada' },
      { key: 'salida', label: 'Salida' }
    ]
  },
  spaces: {
    title: 'Espacios',
    description: 'Disponibilidad y ocupación actual.',
    emptyMessage: 'Aún no hay espacios configurados.',
    columns: [
      { key: 'espacio', label: 'Espacio' },
      { key: 'parqueadero', label: 'Parqueadero' },
      { key: 'tipo', label: 'Tipo' },
      { key: 'estado', label: 'Estado' }
    ]
  },
  invoices: {
    title: 'Facturas',
    description: 'Consulta los cobros registrados.',
    emptyMessage: 'No hay facturas registradas.',
    columns: [
      { key: 'factura', label: 'N.º' },
      { key: 'placa', label: 'Placa' },
      { key: 'cliente', label: 'Cliente' },
      { key: 'total', label: 'Total' },
      { key: 'pago', label: 'Método de pago' },
      { key: 'fecha', label: 'Fecha' }
    ]
  },
  incidents: {
    title: 'Incidentes',
    description: 'Novedades reportadas en los parqueaderos.',
    emptyMessage: 'No hay incidentes registrados.',
    columns: [
      { key: 'parqueadero', label: 'Parqueadero' },
      { key: 'descripcion', label: 'Descripción' },
      { key: 'fecha', label: 'Fecha' }
    ]
  },
  team: {
    title: 'Equipo operativo',
    description: 'Personal activo de operación, vigilancia y supervisión.',
    emptyMessage: 'Aún no hay colaboradores registrados.',
    columns: [
      { key: 'nombre', label: 'Nombre' },
      { key: 'correo', label: 'Correo' },
      { key: 'rol', label: 'Rol' },
      { key: 'estado', label: 'Estado' }
    ]
  },
  users: {
    title: 'Usuarios',
    description: 'Cuentas registradas y roles asignados.',
    emptyMessage: 'Aún no hay usuarios registrados.',
    columns: [
      { key: 'id', label: 'ID' },
      { key: 'nombre', label: 'Nombre' },
      { key: 'correo', label: 'Correo' },
      { key: 'telefono', label: 'Teléfono' },
      { key: 'rol', label: 'Rol' },
      { key: 'estado', label: 'Estado' }
    ]
  },
  roles: {
    title: 'Roles y permisos',
    description: 'Matriz de acceso para cada tipo de cuenta.',
    emptyMessage: 'No hay roles configurados.',
    columns: [{ key: 'rol', label: 'Rol' }, { key: 'permisos', label: 'Permisos' }]
  },
  tariffs: {
    title: 'Tarifas',
    description: 'Precios configurados por tipo de vehículo y periodo.',
    emptyMessage: 'No hay tarifas registradas.',
    columns: [
      { key: 'vehiculo', label: 'Vehículo' },
      { key: 'periodo', label: 'Periodo' },
      { key: 'precio', label: 'Precio' }
    ]
  },
  parking: {
    title: 'Parqueaderos',
    description: 'Infraestructura y capacidad registrada.',
    emptyMessage: 'No hay parqueaderos configurados.',
    columns: [
      { key: 'nombre', label: 'Nombre' },
      { key: 'direccion', label: 'Dirección' },
      { key: 'capacidad', label: 'Capacidad' },
      { key: 'motos', label: 'Motos' },
      { key: 'autos', label: 'Autos' },
      { key: 'espacios_configurados', label: 'Espacios creados' }
    ]
  },
  reports: {
    title: 'Reportes',
    description: 'Resumen diario de facturación registrada.',
    emptyMessage: 'No hay facturas para el periodo consultado.',
    columns: [
      { key: 'fecha', label: 'Fecha' },
      { key: 'facturas', label: 'Facturas' },
      { key: 'ingresos', label: 'Ingresos' }
    ]
  }
};

async function loadRoleExtras(role, userId) {
  if (role === 'cliente') {
    const [vehicles, reservations] = await Promise.all([
      portalModel.getPageRows('vehicles', userId),
      portalModel.getPageRows('reservations', userId)
    ]);
    return {
      vehicles: vehicles.slice(0, 6),
      reservations: reservations.filter((r) => ['pendiente', 'confirmada'].includes(r.estado)).slice(0, 5)
    };
  }
  if (role === 'operador') {
    const movements = await portalModel.getPageRows('access', userId);
    return { openMovements: movements.filter((m) => m.is_open).slice(0, 8) };
  }
  if (role === 'vigilante') {
    const [incidents, formOptions] = await Promise.all([
      portalModel.getPageRows('incidents', userId),
      operationsModel.getFormOptions('incidents', userId)
    ]);
    return { incidents: incidents.slice(0, 6), parkingLots: formOptions.parkingLots || [] };
  }
  if (role === 'supervisor') {
    const [team, reports] = await Promise.all([
      portalModel.getPageRows('team', userId),
      portalModel.getPageRows('reports', userId)
    ]);
    return { team: team.slice(0, 8), reports: reports.slice(0, 5) };
  }
  if (role === 'administrador') {
    const tariffs = await portalModel.getPageRows('tariffs', userId);
    return { tariffs };
  }
  return {};
}

function overview(role) {
  return async function renderOverview(req, res, next) {
    try {
      const includePrivateDetails = role !== 'cliente';
      const includeVehicles = role === 'operador';
      const [metrics, spacesMap, roleExtras] = await Promise.all([
        portalModel.getOverview(role, req.currentUser.id),
        portalModel.getSpacesMap({ includePrivateDetails, includeVehicles }),
        loadRoleExtras(role, req.currentUser.id)
      ]);
      const chartScale = Math.max(1, ...metrics.map((metric) => Number(metric.value)));
      const chartMetrics = metrics.map((metric) => ({
        ...metric,
        value: Number(metric.value),
        barWidth: (Number(metric.value) / chartScale) * 100
      }));
      res.render('dashboard/overview', {
        title: `${res.locals.roleLabel} | Palkia Unova`,
        pageTitle: overviewCopy[role].title,
        pageDescription: overviewCopy[role].description,
        role,
        metrics,
        chartMetrics,
        chartScale,
        spacesMap,
        roleExtras,
        quickLinks: res.locals.navItems.filter((item) => item.path !== getRoleConfig(role).home)
      });
    } catch (error) {
      next(error);
    }
  };
}

function tablePage(resource) {
  return async function renderTablePage(req, res, next) {
    const page = tablePages[resource];

    try {
      const canManageAccess = resource === 'access' && req.currentUser.role === 'operador';
      const canReportIncident = resource === 'incidents' && req.currentUser.role === 'vigilante';
      const needsFormOptions = resource === 'reservations' || canManageAccess || canReportIncident;
      const needsSpacesMap = resource === 'spaces';
      const [rows, roles, formOptions, spacesMap] = await Promise.all([
        portalModel.getPageRows(resource, req.currentUser.id),
        resource === 'users' ? userModel.listRoles() : Promise.resolve([]),
        needsFormOptions
          ? operationsModel.getFormOptions(resource, req.currentUser.id)
          : Promise.resolve({}),
        needsSpacesMap
          ? portalModel.getSpacesMap({
              includePrivateDetails: req.currentUser.role !== 'cliente',
              includeVehicles: req.currentUser.role === 'operador'
            })
          : Promise.resolve(null)
      ]);
      res.render('dashboard/table', {
        title: `${page.title} | Palkia Unova`,
        pageTitle: page.title,
        pageDescription: page.description,
        emptyMessage: page.emptyMessage,
        columns: page.columns,
        rows,
        resource,
        roles,
        formOptions,
        spacesMap,
        canManageAccess,
        canReportIncident
      });
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { overview, tablePage };
