const roles = {
  cliente: {
    label: 'Cliente',
    home: '/cliente',
    permissions: [
      { key: 'cliente.dashboard', label: 'Resumen', path: '/cliente' },
      { key: 'cliente.perfil', label: 'Mi perfil', path: '/cliente/perfil' },
      { key: 'cliente.vehiculos', label: 'Mis vehículos', path: '/cliente/vehiculos' },
      { key: 'cliente.reservas', label: 'Mis reservas', path: '/cliente/reservas' },
      { key: 'cliente.historial', label: 'Historial', path: '/cliente/historial' }
    ]
  },
  operador: {
    label: 'Operador / Cajero',
    home: '/operador',
    permissions: [
      { key: 'operador.dashboard', label: 'Resumen', path: '/operador' },
      { key: 'operador.accesos', label: 'Ingresos y salidas', path: '/operador/accesos' },
      { key: 'operador.espacios', label: 'Espacios', path: '/operador/espacios' },
      { key: 'operador.facturas', label: 'Facturas', path: '/operador/facturas' }
    ]
  },
  vigilante: {
    label: 'Vigilante',
    home: '/vigilante',
    permissions: [
      { key: 'vigilante.dashboard', label: 'Resumen', path: '/vigilante' },
      { key: 'vigilante.accesos', label: 'Control de accesos', path: '/vigilante/accesos' },
      { key: 'vigilante.espacios', label: 'Espacios', path: '/vigilante/espacios' },
      { key: 'vigilante.incidentes', label: 'Incidentes', path: '/vigilante/incidentes' }
    ]
  },
  supervisor: {
    label: 'Supervisor',
    home: '/supervisor',
    permissions: [
      { key: 'supervisor.dashboard', label: 'Resumen', path: '/supervisor' },
      { key: 'supervisor.operacion', label: 'Operación', path: '/supervisor/operacion' },
      { key: 'supervisor.reportes', label: 'Reportes', path: '/supervisor/reportes' },
      { key: 'supervisor.equipo', label: 'Equipo', path: '/supervisor/equipo' }
    ]
  },
  administrador: {
    label: 'Administrador',
    home: '/administrador',
    permissions: [
      { key: 'administrador.dashboard', label: 'Resumen', path: '/administrador' },
      { key: 'administrador.usuarios', label: 'Usuarios', path: '/administrador/usuarios' },
      { key: 'administrador.roles', label: 'Roles y permisos', path: '/administrador/roles' },
      { key: 'administrador.tarifas', label: 'Tarifas', path: '/administrador/tarifas' },
      { key: 'administrador.parqueaderos', label: 'Parqueaderos', path: '/administrador/parqueaderos' },
      { key: 'administrador.reportes', label: 'Reportes', path: '/administrador/reportes' }
    ]
  }
};

function getRoleConfig(role) {
  return typeof role === 'string' ? roles[role.toLowerCase()] || null : null;
}

module.exports = { roles, getRoleConfig };
