const { pool } = require('../config/database');

class OperationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'OperationError';
    this.statusCode = statusCode;
  }
}

function assertPositiveId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new OperationError(`${label} no es válido.`);
  }
  return id;
}

function moneyTimesUnits(value, units) {
  const match = String(value).match(/^(\d{1,8})(?:\.(\d{1,2}))?$/);
  if (!match) {
    throw new OperationError('La tarifa configurada no tiene un formato de precio válido.', 409);
  }

  const cents = BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0') || '0');
  const total = cents * BigInt(units);
  if (total > 9999999999n) {
    throw new OperationError('El total supera el máximo permitido para una factura.', 409);
  }

  return `${total / 100n}.${String(total % 100n).padStart(2, '0')}`;
}

async function getFormOptions(resource, userId) {
  if (resource === 'reservations') {
    const [vehicles] = await pool.execute(
      'SELECT id, placa, tipo, marca, modelo FROM vehiculos WHERE usuario_id = ? ORDER BY placa',
      [userId]
    );
    const [spaces] = await pool.execute(
      `SELECT espacios.id, espacios.tipo, espacios.estado, parqueaderos.id AS parqueadero_id, parqueaderos.nombre AS parqueadero
       FROM espacios
       JOIN parqueaderos ON parqueaderos.id = espacios.parqueadero_id
       ORDER BY parqueaderos.nombre, espacios.id`
    );
    return { vehicles, spaces };
  }

  if (resource === 'access') {
    const [vehicles] = await pool.execute(
      'SELECT id, placa, tipo, marca, modelo FROM vehiculos ORDER BY placa LIMIT 500'
    );
    const [spaces] = await pool.execute(
      `SELECT espacios.id, espacios.tipo, parqueaderos.id AS parqueadero_id, parqueaderos.nombre AS parqueadero
       FROM espacios
       JOIN parqueaderos ON parqueaderos.id = espacios.parqueadero_id
       WHERE espacios.estado = 'disponible'
       ORDER BY parqueaderos.nombre, espacios.id`
    );
    return { vehicles, spaces };
  }

  if (resource === 'incidents') {
    const [parkingLots] = await pool.execute(
      'SELECT id, nombre FROM parqueaderos ORDER BY nombre'
    );
    return { parkingLots };
  }

  return {};
}

async function createVehicle({ userId, plate, type, brand, model }) {
  const [result] = await pool.execute(
    'INSERT INTO vehiculos (placa, tipo, marca, modelo, usuario_id) VALUES (?, ?, ?, ?, ?)',
    [plate, type, brand, model, userId]
  );
  return { id: result.insertId, plate, type, brand, model };
}

async function deleteVehicle({ userId, vehicleId }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [vehicles] = await connection.execute(
      'SELECT id FROM vehiculos WHERE id = ? AND usuario_id = ? LIMIT 1 FOR UPDATE',
      [vehicleId, userId]
    );
    if (!vehicles[0]) {
      await connection.rollback();
      return false;
    }

    const [movements] = await connection.execute(
      'SELECT id FROM ingresos_salidas WHERE vehiculo_id = ? LIMIT 1 FOR UPDATE',
      [vehicleId]
    );
    const [reservations] = await connection.execute(
      'SELECT id FROM reservas WHERE vehiculo_id = ? LIMIT 1 FOR UPDATE',
      [vehicleId]
    );
    if (movements.length || reservations.length) {
      throw new OperationError('No puedes eliminar un vehículo con movimientos o reservas asociados.', 409);
    }

    await connection.execute(
      'DELETE FROM vehiculos WHERE id = ? AND usuario_id = ?',
      [vehicleId, userId]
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

async function createReservation({ userId, vehicleId, parkingId, spaceId, dateTime }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [futureRows] = await connection.execute(
      'SELECT ? > CURRENT_TIMESTAMP AS is_future',
      [dateTime]
    );
    if (!futureRows[0].is_future) {
      throw new OperationError('La fecha de reserva debe ser futura.');
    }

    const [vehicles] = await connection.execute(
      'SELECT id, tipo FROM vehiculos WHERE id = ? AND usuario_id = ? LIMIT 1 FOR UPDATE',
      [vehicleId, userId]
    );
    if (!vehicles[0]) {
      throw new OperationError('Selecciona uno de tus vehículos.', 404);
    }

    const [spaces] = await connection.execute(
      'SELECT id FROM espacios WHERE id = ? AND parqueadero_id = ? AND tipo = ? LIMIT 1 FOR UPDATE',
      [spaceId, parkingId, vehicles[0].tipo]
    );
    if (!spaces[0]) {
      throw new OperationError('El espacio no corresponde al parqueadero o al tipo de vehículo.', 409);
    }

    const [conflicts] = await connection.execute(
      `SELECT id FROM reservas
       WHERE espacio_id = ? AND fecha_reserva = ? AND estado IN ('pendiente', 'confirmada')
       LIMIT 1 FOR UPDATE`,
      [spaceId, dateTime]
    );
    if (conflicts.length) {
      throw new OperationError('Ese espacio ya tiene una reserva para esa hora.', 409);
    }

    const [result] = await connection.execute(
      `INSERT INTO reservas
         (usuario_id, vehiculo_id, parqueadero_id, espacio_id, fecha_reserva, estado)
       VALUES (?, ?, ?, ?, ?, 'pendiente')`,
      [userId, vehicleId, parkingId, spaceId, dateTime]
    );

    await connection.commit();
    return { id: result.insertId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function cancelReservation({ userId, reservationId }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [reservations] = await connection.execute(
      `SELECT id, estado, fecha_reserva, fecha_reserva > CURRENT_TIMESTAMP AS is_future
       FROM reservas WHERE id = ? AND usuario_id = ? LIMIT 1 FOR UPDATE`,
      [reservationId, userId]
    );
    const reservation = reservations[0];
    if (!reservation) {
      await connection.rollback();
      return false;
    }
    if (!['pendiente', 'confirmada'].includes(reservation.estado) || !reservation.is_future) {
      throw new OperationError('La reserva ya no se puede cancelar.', 409);
    }

    await connection.execute(
      "UPDATE reservas SET estado = 'cancelada' WHERE id = ?",
      [reservationId]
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

async function checkIn({ vehicleId, parkingId, spaceId }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [vehicles] = await connection.execute(
      'SELECT id, tipo FROM vehiculos WHERE id = ? LIMIT 1 FOR UPDATE',
      [vehicleId]
    );
    if (!vehicles[0]) {
      throw new OperationError('No se encontró el vehículo seleccionado.', 404);
    }

    const [spaces] = await connection.execute(
      `SELECT id, tipo, estado FROM espacios
       WHERE id = ? AND parqueadero_id = ? LIMIT 1 FOR UPDATE`,
      [spaceId, parkingId]
    );
    const space = spaces[0];
    if (!space || space.tipo !== vehicles[0].tipo) {
      throw new OperationError('El espacio no corresponde al parqueadero o al tipo de vehículo.', 409);
    }
    if (space.estado !== 'disponible') {
      throw new OperationError('El espacio seleccionado ya no está disponible.', 409);
    }

    const [openMovements] = await connection.execute(
      'SELECT id FROM ingresos_salidas WHERE vehiculo_id = ? AND hora_salida IS NULL LIMIT 1 FOR UPDATE',
      [vehicleId]
    );
    if (openMovements.length) {
      throw new OperationError('Este vehículo ya tiene un ingreso sin registrar salida.', 409);
    }

    const [reservations] = await connection.execute(
      `SELECT id FROM reservas
       WHERE vehiculo_id = ? AND parqueadero_id = ? AND espacio_id = ?
         AND estado IN ('pendiente', 'confirmada')
         AND DATE_FORMAT(fecha_reserva, '%Y-%m-%d %H:%i')
           = DATE_FORMAT(CURRENT_TIMESTAMP, '%Y-%m-%d %H:%i')
       LIMIT 1 FOR UPDATE`,
      [vehicleId, parkingId, spaceId]
    );
    const reservationId = reservations[0] ? reservations[0].id : null;

    const [result] = await connection.execute(
      `INSERT INTO ingresos_salidas
         (vehiculo_id, parqueadero_id, espacio_id, reserva_id, hora_entrada)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [vehicleId, parkingId, spaceId, reservationId]
    );
    if (reservationId !== null) {
      await connection.execute(
        "UPDATE reservas SET estado = 'utilizada' WHERE id = ?",
        [reservationId]
      );
    }
    await connection.execute(
      "UPDATE espacios SET estado = 'ocupado' WHERE id = ?",
      [spaceId]
    );
    await connection.commit();
    return { id: result.insertId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function checkOut({ movementId, paymentMethod }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [movements] = await connection.execute(
      `SELECT ingresos_salidas.id, ingresos_salidas.vehiculo_id, ingresos_salidas.espacio_id,
              vehiculos.tipo, ingresos_salidas.hora_entrada
       FROM ingresos_salidas
       JOIN vehiculos ON vehiculos.id = ingresos_salidas.vehiculo_id
       WHERE ingresos_salidas.id = ? AND ingresos_salidas.hora_salida IS NULL
       LIMIT 1 FOR UPDATE`,
      [movementId]
    );
    const movement = movements[0];
    if (!movement) {
      throw new OperationError('El movimiento no existe o ya fue cerrado.', 409);
    }

    const [invoices] = await connection.execute(
      'SELECT id FROM facturas WHERE ingreso_salida_id = ? LIMIT 1 FOR UPDATE',
      [movementId]
    );
    if (invoices.length) {
      throw new OperationError('Este movimiento ya tiene una factura.', 409);
    }

    const [tariffs] = await connection.execute(
      `SELECT precio FROM tarifas
       WHERE tipo_vehiculo = ? AND LOWER(tiempo) IN ('hora', 'por hora')
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [movement.tipo]
    );
    if (!tariffs[0]) {
      throw new OperationError(`Configura una tarifa por hora para ${movement.tipo} antes de registrar la salida.`, 409);
    }

    const [durationRows] = await connection.execute(
      `SELECT GREATEST(1, CEIL(TIMESTAMPDIFF(MINUTE, hora_entrada, CURRENT_TIMESTAMP) / 60)) AS billed_hours
       FROM ingresos_salidas WHERE id = ?`,
      [movementId]
    );
    const billedHours = Number(durationRows[0].billed_hours);
    const total = moneyTimesUnits(tariffs[0].precio, billedHours);

    const [result] = await connection.execute(
      `INSERT INTO facturas (ingreso_salida_id, total, metodo_pago, fecha_pago)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
      [movementId, total, paymentMethod]
    );
    await connection.execute(
      'UPDATE ingresos_salidas SET hora_salida = CURRENT_TIMESTAMP WHERE id = ?',
      [movementId]
    );
    if (movement.espacio_id !== null) {
      await connection.execute(
        "UPDATE espacios SET estado = 'disponible' WHERE id = ?",
        [movement.espacio_id]
      );
    }

    await connection.commit();
    return { invoiceId: result.insertId, total, billedHours };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function createIncident({ parkingId, description }) {
  const [parkingLots] = await pool.execute(
    'SELECT id FROM parqueaderos WHERE id = ? LIMIT 1',
    [parkingId]
  );
  if (!parkingLots[0]) {
    throw new OperationError('No se encontró el parqueadero seleccionado.', 404);
  }

  const [result] = await pool.execute(
    'INSERT INTO incidentes (parqueadero_id, descripcion, fecha) VALUES (?, ?, CURRENT_TIMESTAMP)',
    [parkingId, description]
  );
  return { id: result.insertId };
}

async function createTariff({ type, price }) {
  const [rows] = await pool.execute(
    `SELECT id FROM tarifas
     WHERE tipo_vehiculo = ? AND LOWER(tiempo) IN ('hora', 'por hora')
     ORDER BY id`,
    [type]
  );
  if (rows.length > 1) {
    throw new OperationError('Hay varias tarifas por hora para este vehículo. Revisa los datos existentes antes de continuar.', 409);
  }

  if (rows[0]) {
    await pool.execute(
      'UPDATE tarifas SET precio = ?, tiempo = ? WHERE id = ?',
      [price, 'hora', rows[0].id]
    );
    return { id: rows[0].id };
  }

  const [result] = await pool.execute(
    'INSERT INTO tarifas (tipo_vehiculo, tiempo, precio) VALUES (?, ?, ?)',
    [type, 'hora', price]
  );
  return { id: result.insertId };
}

async function createParking({ name, address, motorcycleSpaces, carSpaces }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const totalCapacity = motorcycleSpaces + carSpaces;
    const [result] = await connection.execute(
      `INSERT INTO parqueaderos
         (nombre, direccion, capacidad_total, capacidad_motos, capacidad_autos)
       VALUES (?, ?, ?, ?, ?)`,
      [name, address, totalCapacity, motorcycleSpaces, carSpaces]
    );

    for (let index = 0; index < motorcycleSpaces; index += 1) {
      await connection.execute(
        "INSERT INTO espacios (parqueadero_id, tipo, estado) VALUES (?, 'moto', 'disponible')",
        [result.insertId]
      );
    }
    for (let index = 0; index < carSpaces; index += 1) {
      await connection.execute(
        "INSERT INTO espacios (parqueadero_id, tipo, estado) VALUES (?, 'auto', 'disponible')",
        [result.insertId]
      );
    }

    await connection.commit();
    return { id: result.insertId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  OperationError,
  assertPositiveId,
  moneyTimesUnits,
  getFormOptions,
  createVehicle,
  deleteVehicle,
  createReservation,
  cancelReservation,
  checkIn,
  checkOut,
  createIncident,
  createTariff,
  createParking
};
