const rolePreviews = {
  cliente: {
    welcome: 'Administra tus vehículos, reservas y visitas desde un solo lugar.',
    activityRows: [
      ['08:30', 'Reserva confirmada', 'PQR-482 · A-12', 'Palkia Centro'],
      ['06 dic', 'Salida registrada', 'PQR-482', 'Palkia Centro'],
      ['04 dic', 'Factura pagada', 'F-1041 · $4.000', 'Palkia Centro']
    ],
    metrics: [
      { label: 'Vehículos registrados', value: '02', note: 'Auto y motocicleta' },
      { label: 'Reservas próximas', value: '01', note: 'Hoy · 08:30 a. m.' },
      { label: 'Visitas completadas', value: '12', note: 'Historial disponible' }
    ]
  },
  operador: {
    welcome: 'Controla la actividad diaria de los parqueaderos y sus cobros.',
    activityRows: [
      ['08:14', 'Ingreso', 'PQR-482 · A-12', 'Palkia Centro'],
      ['08:07', 'Ingreso', 'KLM-731 · M-04', 'Palkia Centro'],
      ['07:52', 'Salida y cobro', 'RTY-209 · $12.000', 'Palkia Norte']
    ],
    metrics: [
      { label: 'Ingresos registrados', value: '18', note: 'Durante el turno' },
      { label: 'Espacios ocupados', value: '24', note: 'De 40 espacios' },
      { label: 'Cobros del día', value: '$186.000', note: 'Valores ilustrativos' }
    ]
  },
  vigilante: {
    welcome: 'Consulta movimientos, disponibilidad y novedades de seguridad.',
    activityRows: [
      ['08:14', 'Acceso validado', 'PQR-482 · Ingreso', 'Palkia Centro'],
      ['08:05', 'Novedad reportada', 'INC-023 · A-09', 'Palkia Centro'],
      ['07:52', 'Acceso validado', 'RTY-209 · Salida', 'Palkia Norte']
    ],
    metrics: [
      { label: 'Accesos del turno', value: '18', note: 'Ingresos y salidas' },
      { label: 'Espacios disponibles', value: '16', note: 'En todos los sectores' },
      { label: 'Novedades abiertas', value: '02', note: 'Requieren seguimiento' }
    ]
  },
  supervisor: {
    welcome: 'Supervisa el estado de la operación, el equipo y los resultados.',
    activityRows: [
      ['08:14', 'Ingreso registrado', 'PQR-482', 'Palkia Centro'],
      ['08:05', 'Incidente reportado', 'INC-023', 'Palkia Centro'],
      ['07:45', 'Inicio de turno', 'Laura P. · Supervisora', 'Palkia Sur']
    ],
    metrics: [
      { label: 'Movimientos de hoy', value: '42', note: 'En todos los parqueaderos' },
      { label: 'Equipo en turno', value: '06', note: 'Operación y vigilancia' },
      { label: 'Ingresos del día', value: '$428.000', note: 'Valores ilustrativos' }
    ]
  },
  administrador: {
    welcome: 'Gestiona la configuración, los accesos y la infraestructura.',
    activityRows: [
      ['08:14', 'Movimiento registrado', 'PQR-482', 'Palkia Centro'],
      ['07:58', 'Cuenta activada', 'andrea@palkia.local', 'Administración'],
      ['Ayer', 'Tarifa actualizada', 'Motocicleta · $4.000/h', 'Administración']
    ],
    metrics: [
      { label: 'Cuentas activas', value: '24', note: 'Todos los perfiles' },
      { label: 'Parqueaderos', value: '03', note: 'Configurados' },
      { label: 'Tarifas vigentes', value: '02', note: 'Auto y motocicleta' }
    ]
  }
};

const sectionPreviews = {
  perfil: {
    description: 'Datos generales asociados a la cuenta de demostración.',
    columns: ['Dato', 'Información'],
    rows: [
      ['Nombre', 'Usuario de demostración'],
      ['Correo', 'demo@palkia.local'],
      ['Tipo de cuenta', 'Cliente'],
      ['Estado', 'Activa']
    ]
  },
  vehiculos: {
    description: 'Vehículos de ejemplo registrados en el perfil.',
    columns: ['Placa', 'Vehículo', 'Tipo', 'Estado'],
    rows: [
      ['PQR-482', 'Mazda 2', 'Automóvil', 'Activo'],
      ['KLM-731', 'Yamaha XTZ', 'Motocicleta', 'Activo']
    ]
  },
  reservas: {
    description: 'Reservas de llegada de ejemplo y su estado.',
    columns: ['Fecha', 'Vehículo', 'Parqueadero', 'Espacio', 'Estado'],
    rows: [
      ['Hoy · 08:30', 'PQR-482', 'Palkia Centro', 'A-12', 'Confirmada'],
      ['Ayer · 14:00', 'KLM-731', 'Palkia Centro', 'M-04', 'Utilizada']
    ]
  },
  historial: {
    description: 'Movimientos completados y cobros ilustrativos.',
    columns: ['Fecha', 'Placa', 'Estadía', 'Total', 'Pago'],
    rows: [
      ['06 dic · 10:15', 'PQR-482', '2 h 10 min', '$12.000', 'Tarjeta'],
      ['04 dic · 16:40', 'KLM-731', '1 h 25 min', '$4.000', 'Efectivo']
    ]
  },
  accesos: {
    description: 'Movimientos de entrada y salida de muestra.',
    columns: ['Hora', 'Placa', 'Vehículo', 'Espacio', 'Movimiento'],
    rows: [
      ['08:14', 'PQR-482', 'Automóvil', 'A-12', 'Ingreso'],
      ['08:07', 'KLM-731', 'Motocicleta', 'M-04', 'Ingreso'],
      ['07:52', 'RTY-209', 'Automóvil', 'A-08', 'Salida']
    ]
  },
  espacios: {
    description: 'Estado de espacios ilustrativos para este parqueadero.',
    columns: ['Espacio', 'Sector', 'Tipo', 'Estado'],
    rows: [
      ['A-12', 'Nivel 1', 'Automóvil', 'Ocupado'],
      ['A-13', 'Nivel 1', 'Automóvil', 'Disponible'],
      ['M-04', 'Nivel 1', 'Motocicleta', 'Ocupado'],
      ['M-05', 'Nivel 1', 'Motocicleta', 'Disponible']
    ]
  },
  facturas: {
    description: 'Cobros ilustrativos calculados al registrar la salida.',
    columns: ['N.º', 'Placa', 'Duración', 'Total', 'Método'],
    rows: [
      ['F-1048', 'RTY-209', '2 h', '$12.000', 'Tarjeta'],
      ['F-1047', 'HJK-551', '1 h', '$4.000', 'Efectivo']
    ]
  },
  incidentes: {
    description: 'Novedades de muestra reportadas por el equipo.',
    columns: ['N.º', 'Parqueadero', 'Novedad', 'Hora', 'Estado'],
    rows: [
      ['INC-023', 'Palkia Centro', 'Vehículo mal estacionado en A-09', '08:05', 'En revisión'],
      ['INC-022', 'Palkia Norte', 'Luminaria fuera de servicio', '07:42', 'Reportado']
    ]
  },
  operacion: {
    description: 'Resumen ilustrativo de movimientos recientes.',
    columns: ['Hora', 'Parqueadero', 'Ingresos', 'Salidas', 'Ocupación'],
    rows: [
      ['08:00–09:00', 'Palkia Centro', '12', '07', '72%'],
      ['08:00–09:00', 'Palkia Norte', '08', '05', '61%'],
      ['08:00–09:00', 'Palkia Sur', '06', '04', '54%']
    ]
  },
  reportes: {
    description: 'Cifras de ejemplo para revisar actividad e ingresos.',
    columns: ['Fecha', 'Movimientos', 'Facturas', 'Ingresos'],
    rows: [
      ['Hoy', '42', '31', '$428.000'],
      ['Ayer', '57', '44', '$596.000'],
      ['05 dic', '49', '38', '$512.000']
    ]
  },
  equipo: {
    description: 'Personal de muestra asignado a los turnos operativos.',
    columns: ['Nombre', 'Rol', 'Turno', 'Estado'],
    rows: [
      ['Andrea M.', 'Operador', '06:00–14:00', 'En turno'],
      ['Carlos R.', 'Vigilante', '06:00–14:00', 'En turno'],
      ['Laura P.', 'Supervisor', '08:00–16:00', 'En turno']
    ]
  },
  usuarios: {
    description: 'Cuentas ilustrativas y perfiles asignados.',
    columns: ['Nombre', 'Correo', 'Rol', 'Estado'],
    rows: [
      ['Andrea M.', 'andrea@palkia.local', 'Operador', 'Activo'],
      ['Carlos R.', 'carlos@palkia.local', 'Vigilante', 'Activo'],
      ['Usuario demo', 'demo@palkia.local', 'Cliente', 'Activo']
    ]
  },
  roles: {
    description: 'Perfiles disponibles y alcance general de cada uno.',
    columns: ['Rol', 'Módulos principales', 'Estado'],
    rows: [
      ['Cliente', 'Perfil, vehículos, reservas, historial', 'Activo'],
      ['Operador', 'Accesos, espacios, facturas', 'Activo'],
      ['Vigilante', 'Accesos, espacios, incidentes', 'Activo'],
      ['Supervisor', 'Operación, reportes, equipo', 'Activo'],
      ['Administrador', 'Usuarios, roles, tarifas, parqueaderos', 'Activo']
    ]
  },
  tarifas: {
    description: 'Tarifas de ejemplo configuradas por tipo de vehículo.',
    columns: ['Vehículo', 'Periodo', 'Precio', 'Estado'],
    rows: [
      ['Automóvil', 'Por hora', '$6.000', 'Vigente'],
      ['Motocicleta', 'Por hora', '$4.000', 'Vigente']
    ]
  },
  parqueaderos: {
    description: 'Infraestructura ilustrativa y capacidad registrada.',
    columns: ['Nombre', 'Dirección', 'Capacidad', 'Ocupación'],
    rows: [
      ['Palkia Centro', 'Calle 10 # 20-30', '20 espacios', '72%'],
      ['Palkia Norte', 'Carrera 8 # 45-12', '12 espacios', '61%'],
      ['Palkia Sur', 'Avenida 3 # 18-40', '08 espacios', '54%']
    ]
  }
};

module.exports = { rolePreviews, sectionPreviews };
