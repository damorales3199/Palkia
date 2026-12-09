const { pool } = require('../config/database');

async function queryRows(sql, values = []) {
  const [rows] = await pool.execute(sql, values);
  return rows;
}

async function count(sql, values = []) {
  const [row] = await queryRows(sql, values);
  return Number(row.total);
}

async function getOverview(role, userId) {
  const definitions = {
    cliente: [
      ['Vehículos registrados', 'SELECT COUNT(*) AS total FROM vehiculos WHERE usuario_id = ?', [userId]],
      ['Reservas activas', "SELECT COUNT(*) AS total FROM reservas WHERE usuario_id = ? AND estado IN ('pendiente', 'confirmada')", [userId]],
      ['Estacionamientos', 'SELECT COUNT(*) AS total FROM ingresos_salidas i JOIN vehiculos v ON v.id = i.vehiculo_id WHERE v.usuario_id = ?', [userId]]
    ],
    operador: [
      ['Vehículos en el parqueadero', 'SELECT COUNT(*) AS total FROM ingresos_salidas WHERE hora_salida IS NULL', []],
      ["Espacios disponibles", "SELECT COUNT(*) AS total FROM espacios WHERE estado = 'disponible'", []],
      ['Facturas de hoy', 'SELECT COUNT(*) AS total FROM facturas WHERE DATE(fecha_pago) = CURRENT_DATE()', []]
    ],
    vigilante: [
      ['Accesos abiertos', 'SELECT COUNT(*) AS total FROM ingresos_salidas WHERE hora_salida IS NULL', []],
      ['Incidentes de hoy', 'SELECT COUNT(*) AS total FROM incidentes WHERE DATE(fecha) = CURRENT_DATE()', []],
      ["Espacios disponibles", "SELECT COUNT(*) AS total FROM espacios WHERE estado = 'disponible'", []]
    ],
    supervisor: [
      ['Movimientos activos', 'SELECT COUNT(*) AS total FROM ingresos_salidas WHERE hora_salida IS NULL', []],
      ['Incidentes de hoy', 'SELECT COUNT(*) AS total FROM incidentes WHERE DATE(fecha) = CURRENT_DATE()', []],
      ['Colaboradores activos', "SELECT COUNT(*) AS total FROM usuarios u JOIN roles r ON r.id = u.rol_id WHERE u.estado = 'activo' AND r.nombre IN ('operador', 'vigilante', 'supervisor')", []]
    ],
    administrador: [
      ['Usuarios registrados', 'SELECT COUNT(*) AS total FROM usuarios', []],
      ['Parqueaderos', 'SELECT COUNT(*) AS total FROM parqueaderos', []],
      ['Espacios configurados', 'SELECT COUNT(*) AS total FROM espacios', []],
      ['Tarifas registradas', 'SELECT COUNT(*) AS total FROM tarifas', []]
    ]
  };
  const metrics = definitions[role] || [];

  return Promise.all(metrics.map(async ([label, sql, values]) => ({
    label,
    value: await count(sql, values)
  })));
}

async function getPageRows(resource, userId) {
  const queries = {
    profile: [
      `SELECT 'Nombre completo' AS campo, nombre AS valor FROM usuarios WHERE id = ?
       UNION ALL SELECT 'Correo electrónico', correo FROM usuarios WHERE id = ?
       UNION ALL SELECT 'Teléfono', COALESCE(telefono, 'Sin registrar') FROM usuarios WHERE id = ?
       UNION ALL SELECT 'Tipo de documento', COALESCE(tipo_documento, 'Sin registrar') FROM usuarios WHERE id = ?
       UNION ALL SELECT 'Estado', estado FROM usuarios WHERE id = ?`,
      [userId, userId, userId, userId, userId]
    ],
    vehicles: [
      `SELECT id, placa AS placa, tipo AS tipo, marca AS marca, modelo AS modelo, 'Registrado' AS estado,
              NOT EXISTS (
                SELECT 1 FROM ingresos_salidas
                WHERE ingresos_salidas.vehiculo_id = vehiculos.id
              ) AND NOT EXISTS (
                SELECT 1 FROM reservas WHERE reservas.vehiculo_id = vehiculos.id
              ) AS can_delete
       FROM vehiculos WHERE usuario_id = ? ORDER BY id DESC`,
      [userId]
    ],
    reservations: [
      `SELECT
         reservas.id AS id,
         DATE_FORMAT(reservas.fecha_reserva, '%d/%m/%Y %H:%i') AS fecha,
         parqueaderos.nombre AS parqueadero,
         CONCAT('Espacio ', espacios.id, ' · ', espacios.tipo) AS espacio,
         vehiculos.placa AS placa,
         reservas.estado AS estado,
         reservas.estado IN ('pendiente', 'confirmada')
           AND reservas.fecha_reserva > CURRENT_TIMESTAMP AS can_cancel
       FROM reservas
       LEFT JOIN parqueaderos ON parqueaderos.id = reservas.parqueadero_id
       LEFT JOIN espacios ON espacios.id = reservas.espacio_id
       LEFT JOIN vehiculos ON vehiculos.id = reservas.vehiculo_id
       WHERE reservas.usuario_id = ?
       ORDER BY reservas.fecha_reserva DESC
       LIMIT 100`,
      [userId]
    ],
    history: [
      `SELECT
         DATE_FORMAT(ingresos_salidas.hora_entrada, '%d/%m/%Y %H:%i') AS entrada,
         COALESCE(DATE_FORMAT(ingresos_salidas.hora_salida, '%d/%m/%Y %H:%i'), 'En curso') AS salida,
         vehiculos.placa AS placa,
         COALESCE(CAST(facturas.total AS CHAR), 'Pendiente') AS total,
         COALESCE(facturas.metodo_pago, '—') AS pago
       FROM ingresos_salidas
       JOIN vehiculos ON vehiculos.id = ingresos_salidas.vehiculo_id
       LEFT JOIN facturas ON facturas.ingreso_salida_id = ingresos_salidas.id
       WHERE vehiculos.usuario_id = ?
       ORDER BY ingresos_salidas.hora_entrada DESC
       LIMIT 100`,
      [userId]
    ],
    access: [
      `SELECT
         ingresos_salidas.id AS movimiento,
         vehiculos.placa AS placa,
         vehiculos.tipo AS tipo,
         COALESCE(parqueaderos.nombre, 'Sin asignar') AS parqueadero,
         COALESCE(CONCAT('Espacio ', espacios.id), 'Sin asignar') AS espacio,
         DATE_FORMAT(ingresos_salidas.hora_entrada, '%d/%m/%Y %H:%i') AS entrada,
         COALESCE(DATE_FORMAT(ingresos_salidas.hora_salida, '%d/%m/%Y %H:%i'), 'En curso') AS salida,
         ingresos_salidas.hora_salida IS NULL AS is_open
       FROM ingresos_salidas
       LEFT JOIN vehiculos ON vehiculos.id = ingresos_salidas.vehiculo_id
       LEFT JOIN parqueaderos ON parqueaderos.id = ingresos_salidas.parqueadero_id
       LEFT JOIN espacios ON espacios.id = ingresos_salidas.espacio_id
       ORDER BY ingresos_salidas.hora_entrada DESC
       LIMIT 100`,
      []
    ],
    spaces: [
      `SELECT
         espacios.id AS espacio,
         COALESCE(parqueaderos.nombre, 'Sin asignar') AS parqueadero,
         espacios.tipo AS tipo,
         espacios.estado AS estado
       FROM espacios
       LEFT JOIN parqueaderos ON parqueaderos.id = espacios.parqueadero_id
       ORDER BY parqueaderos.nombre, espacios.id
       LIMIT 200`,
      []
    ],
    invoices: [
      `SELECT
         facturas.id AS factura,
         COALESCE(vehiculos.placa, '—') AS placa,
         COALESCE(usuarios.nombre, 'Sin cuenta asociada') AS cliente,
         CAST(facturas.total AS CHAR) AS total,
         facturas.metodo_pago AS pago,
         DATE_FORMAT(facturas.fecha_pago, '%d/%m/%Y %H:%i') AS fecha
       FROM facturas
       LEFT JOIN ingresos_salidas ON ingresos_salidas.id = facturas.ingreso_salida_id
       LEFT JOIN vehiculos ON vehiculos.id = ingresos_salidas.vehiculo_id
       LEFT JOIN usuarios ON usuarios.id = vehiculos.usuario_id
       ORDER BY facturas.fecha_pago DESC
       LIMIT 100`,
      []
    ],
    incidents: [
      `SELECT
         incidentes.id AS id,
         COALESCE(parqueaderos.nombre, 'Sin asignar') AS parqueadero,
         incidentes.descripcion AS descripcion,
         DATE_FORMAT(incidentes.fecha, '%d/%m/%Y %H:%i') AS fecha
       FROM incidentes
       LEFT JOIN parqueaderos ON parqueaderos.id = incidentes.parqueadero_id
       ORDER BY incidentes.fecha DESC
       LIMIT 100`,
      []
    ],
    team: [
      `SELECT usuarios.nombre AS nombre, usuarios.correo AS correo, roles.nombre AS rol, usuarios.estado AS estado
       FROM usuarios
       JOIN roles ON roles.id = usuarios.rol_id
       WHERE roles.nombre IN ('operador', 'vigilante', 'supervisor')
       ORDER BY roles.nombre, usuarios.nombre
       LIMIT 200`,
      []
    ],
    users: [
      `SELECT
         usuarios.id AS id,
         usuarios.nombre AS nombre,
         usuarios.correo AS correo,
         COALESCE(usuarios.telefono, '—') AS telefono,
         COALESCE(roles.nombre, 'sin rol') AS rol,
         usuarios.rol_id AS role_id,
         usuarios.estado AS estado
       FROM usuarios
       LEFT JOIN roles ON roles.id = usuarios.rol_id
       ORDER BY usuarios.id DESC
       LIMIT 200`,
      []
    ],
    roles: [
      `SELECT
         roles.nombre AS rol,
         COALESCE(GROUP_CONCAT(permisos.nombre ORDER BY permisos.nombre SEPARATOR ', '), 'Sin permisos') AS permisos
       FROM roles
       LEFT JOIN roles_permisos ON roles_permisos.rol_id = roles.id
       LEFT JOIN permisos ON permisos.id = roles_permisos.permiso_id
       GROUP BY roles.id, roles.nombre
       ORDER BY roles.id`,
      []
    ],
    tariffs: [
      `SELECT id, tipo_vehiculo AS vehiculo, tiempo AS periodo, CAST(precio AS CHAR) AS precio
       FROM tarifas ORDER BY tipo_vehiculo, tiempo, id`,
      []
    ],
    parking: [
      `SELECT
         parqueaderos.id AS id,
         parqueaderos.nombre AS nombre,
         parqueaderos.direccion AS direccion,
         parqueaderos.capacidad_total AS capacidad,
         parqueaderos.capacidad_motos AS motos,
         parqueaderos.capacidad_autos AS autos,
         COUNT(espacios.id) AS espacios_configurados
       FROM parqueaderos
       LEFT JOIN espacios ON espacios.parqueadero_id = parqueaderos.id
       GROUP BY parqueaderos.id
       ORDER BY parqueaderos.nombre`,
      []
    ],
    reports: [
      `SELECT
         DATE_FORMAT(fecha_pago, '%d/%m/%Y') AS fecha,
         COUNT(*) AS facturas,
         CAST(SUM(total) AS CHAR) AS ingresos
       FROM facturas
       GROUP BY DATE(fecha_pago)
       ORDER BY DATE(fecha_pago) DESC
       LIMIT 60`,
      []
    ]
  };

  const query = queries[resource];
  if (!query) {
    throw new Error(`Recurso de portal no reconocido: ${resource}`);
  }

  return queryRows(query[0], query[1]);
}

async function getSpacesMap({ includePrivateDetails = false, includeVehicles = false } = {}) {
  const lots = await queryRows(
    `SELECT id, nombre, direccion, capacidad_total, capacidad_motos, capacidad_autos
     FROM parqueaderos
     ORDER BY nombre`
  );

  const spacesSql = includePrivateDetails
    ? `SELECT
         espacios.id,
         espacios.parqueadero_id,
         espacios.tipo,
         espacios.estado,
         active_mov.id AS movement_id,
         DATE_FORMAT(active_mov.hora_entrada, '%d/%m/%Y %H:%i') AS hora_entrada,
         TIMESTAMPDIFF(MINUTE, active_mov.hora_entrada, CURRENT_TIMESTAMP) AS elapsed_minutes,
         active_veh.placa AS placa,
         active_veh.marca AS marca,
         active_veh.modelo AS modelo,
         next_res.id AS reservation_id,
         DATE_FORMAT(next_res.fecha_reserva, '%d/%m/%Y %H:%i') AS reservation_time
       FROM espacios
       LEFT JOIN ingresos_salidas AS active_mov
         ON active_mov.espacio_id = espacios.id AND active_mov.hora_salida IS NULL
       LEFT JOIN vehiculos AS active_veh
         ON active_veh.id = active_mov.vehiculo_id
       LEFT JOIN reservas AS next_res
         ON next_res.id = (
           SELECT r.id FROM reservas r
           WHERE r.espacio_id = espacios.id
             AND r.estado IN ('pendiente', 'confirmada')
             AND r.fecha_reserva >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 HOUR)
           ORDER BY r.fecha_reserva ASC
           LIMIT 1
         )
       ORDER BY espacios.parqueadero_id, espacios.tipo, espacios.id`
    : `SELECT
         espacios.id,
         espacios.parqueadero_id,
         espacios.tipo,
         espacios.estado,
         NULL AS movement_id,
         NULL AS hora_entrada,
         NULL AS elapsed_minutes,
         NULL AS placa,
         NULL AS marca,
         NULL AS modelo,
         NULL AS reservation_id,
         NULL AS reservation_time
       FROM espacios
       ORDER BY espacios.parqueadero_id, espacios.tipo, espacios.id`;

  const spaces = await queryRows(spacesSql);

  const tariffs = await queryRows(
    `SELECT tipo_vehiculo, precio
     FROM tarifas
     WHERE LOWER(tiempo) IN ('hora', 'por hora')
     ORDER BY id DESC`
  );
  const hourlyRates = {};
  tariffs.forEach((row) => {
    if (!hourlyRates[row.tipo_vehiculo]) {
      hourlyRates[row.tipo_vehiculo] = Number(row.precio);
    }
  });

  let availableVehicles = [];
  if (includeVehicles) {
    availableVehicles = await queryRows(
      `SELECT vehiculos.id, vehiculos.placa, vehiculos.tipo, vehiculos.marca, vehiculos.modelo
       FROM vehiculos
       WHERE NOT EXISTS (
         SELECT 1 FROM ingresos_salidas
         WHERE ingresos_salidas.vehiculo_id = vehiculos.id AND ingresos_salidas.hora_salida IS NULL
       )
       ORDER BY vehiculos.placa
       LIMIT 300`
    );
  }

  return {
    lots,
    spaces,
    hourlyRates,
    availableVehicles,
    updatedAt: new Date().toISOString()
  };
}

module.exports = { getOverview, getPageRows, getSpacesMap };
