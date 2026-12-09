const assert = require('node:assert/strict');
const { test } = require('node:test');
const operationsModel = require('../src/models/operations.model');
const operationsController = require('../src/api/controllers/operations.controller');
const { pool } = require('../src/config/database');

function responseRecorder() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('hourly billing rounds partial hours up and keeps decimal arithmetic exact', () => {
  assert.equal(operationsModel.moneyTimesUnits('1250.25', 2), '2500.50');
  assert.equal(operationsModel.moneyTimesUnits('0.01', 3), '0.03');
  assert.throws(
    () => operationsModel.moneyTimesUnits('99999999.99', 101),
    /supera el máximo permitido/
  );
});

test('reservation date-time accepts real calendar minutes and rejects invalid dates', () => {
  assert.equal(
    operationsController.normalizeDateTime('2028-02-29T10:45'),
    '2028-02-29 10:45:00'
  );
  assert.throws(
    () => operationsController.normalizeDateTime('2027-02-29T10:45'),
    /fecha y hora válidas/
  );
});

test('vehicle creation trims make and model and persists them with the vehicle', async () => {
  const originalCreateVehicle = operationsModel.createVehicle;
  const originalExecute = pool.execute;
  let insertedValues;
  let controllerInput;
  pool.execute = async (sql, values) => {
    assert.match(sql, /INSERT INTO vehiculos \(placa, tipo, marca, modelo, usuario_id\)/);
    insertedValues = values;
    return [{ insertId: 19 }];
  };
  operationsModel.createVehicle = async (vehicle) => {
    controllerInput = vehicle;
    return originalCreateVehicle(vehicle);
  };
  const response = responseRecorder();

  try {
    await operationsController.createVehicle({
      body: {
        plate: 'test-101',
        type: 'moto',
        brand: ' Yamaha ',
        model: ' MT-07 '
      },
      currentUser: { id: 8 }
    }, response, (error) => {
      throw error;
    });

    assert.equal(response.statusCode, 201);
    assert.deepEqual(controllerInput, {
      userId: 8,
      plate: 'TEST-101',
      type: 'moto',
      brand: 'Yamaha',
      model: 'MT-07'
    });
    assert.deepEqual(insertedValues, ['TEST-101', 'moto', 'Yamaha', 'MT-07', 8]);
    assert.deepEqual(response.body.vehicle, {
      id: 19,
      plate: 'TEST-101',
      type: 'moto',
      brand: 'Yamaha',
      model: 'MT-07'
    });
  } finally {
    operationsModel.createVehicle = originalCreateVehicle;
    pool.execute = originalExecute;
  }
});

test('vehicle creation rejects blank make or model before writing', async () => {
  const originalCreateVehicle = operationsModel.createVehicle;
  let createCalls = 0;
  operationsModel.createVehicle = async () => {
    createCalls += 1;
    throw new Error('Vehicle creation should not be called for invalid details.');
  };

  try {
    for (const body of [
      { plate: 'TEST-102', type: 'auto', brand: ' ', model: 'Civic' },
      { plate: 'TEST-103', type: 'moto', brand: 'Honda', model: ' ' }
    ]) {
      const response = responseRecorder();
      await operationsController.createVehicle({
        body,
        currentUser: { id: 8 }
      }, response, (error) => {
        throw error;
      });
      assert.equal(response.statusCode, 400);
      assert.match(response.body.message, /marca|modelo/);
    }
    assert.equal(createCalls, 0);
  } finally {
    operationsModel.createVehicle = originalCreateVehicle;
  }
});

test('check-in updates the space and creates a movement in one transaction', async () => {
  const statements = [];
  const transactions = [];
  const originalGetConnection = pool.getConnection;
  const connection = {
    async beginTransaction() {
      transactions.push('begin');
    },
    async execute(sql, values) {
      statements.push({ sql, values });
      if (sql.includes('SELECT id, tipo FROM vehiculos')) {
        return [[{ id: 3, tipo: 'auto' }]];
      }
      if (sql.includes('SELECT id, tipo, estado FROM espacios')) {
        return [[{ id: 6, tipo: 'auto', estado: 'disponible' }]];
      }
      if (sql.includes('hora_salida IS NULL')) {
        return [[]];
      }
      if (sql.includes('FROM reservas')) {
        return [[]];
      }
      if (sql.includes('INSERT INTO ingresos_salidas')) {
        return [{ insertId: 11 }];
      }
      return [{ affectedRows: 1 }];
    },
    async commit() {
      transactions.push('commit');
    },
    async rollback() {
      transactions.push('rollback');
    },
    release() {
      transactions.push('release');
    }
  };
  pool.getConnection = async () => connection;

  try {
    const movement = await operationsModel.checkIn({
      vehicleId: 3,
      parkingId: 2,
      spaceId: 6
    });
    assert.deepEqual(movement, { id: 11 });
    assert.deepEqual(transactions, ['begin', 'commit', 'release']);
    assert.equal(statements.some(({ sql }) => sql.includes("SET estado = 'ocupado'")), true);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('check-in rolls back when the selected space is no longer available', async () => {
  const statements = [];
  const transactions = [];
  const originalGetConnection = pool.getConnection;
  const connection = {
    async beginTransaction() {
      transactions.push('begin');
    },
    async execute(sql) {
      statements.push(sql);
      if (sql.includes('SELECT id, tipo FROM vehiculos')) {
        return [[{ id: 3, tipo: 'auto' }]];
      }
      if (sql.includes('SELECT id, tipo, estado FROM espacios')) {
        return [[{ id: 6, tipo: 'auto', estado: 'ocupado' }]];
      }
      return [[]];
    },
    async commit() {
      transactions.push('commit');
    },
    async rollback() {
      transactions.push('rollback');
    },
    release() {
      transactions.push('release');
    }
  };
  pool.getConnection = async () => connection;

  try {
    await assert.rejects(
      operationsModel.checkIn({ vehicleId: 3, parkingId: 2, spaceId: 6 }),
      /ya no está disponible/
    );
    assert.deepEqual(transactions, ['begin', 'rollback', 'release']);
    assert.equal(statements.some((sql) => sql.includes('INSERT INTO ingresos_salidas')), false);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('check-in links and consumes a reservation scheduled for the current minute', async () => {
  const statements = [];
  const originalGetConnection = pool.getConnection;
  const connection = {
    async beginTransaction() {},
    async execute(sql, values) {
      statements.push({ sql, values });
      if (sql.includes('SELECT id, tipo FROM vehiculos')) {
        return [[{ id: 3, tipo: 'auto' }]];
      }
      if (sql.includes('SELECT id, tipo, estado FROM espacios')) {
        return [[{ id: 6, tipo: 'auto', estado: 'disponible' }]];
      }
      if (sql.includes('hora_salida IS NULL')) {
        return [[]];
      }
      if (sql.includes('FROM reservas')) {
        return [[{ id: 31 }]];
      }
      if (sql.includes('INSERT INTO ingresos_salidas')) {
        return [{ insertId: 11 }];
      }
      return [{ affectedRows: 1 }];
    },
    async commit() {},
    async rollback() {},
    release() {}
  };
  pool.getConnection = async () => connection;

  try {
    const movement = await operationsModel.checkIn({
      vehicleId: 3,
      parkingId: 2,
      spaceId: 6
    });
    assert.deepEqual(movement, { id: 11 });
    assert.deepEqual(
      statements.find(({ sql }) => sql.includes('INSERT INTO ingresos_salidas')).values,
      [3, 2, 6, 31]
    );
    assert.equal(
      statements.some(({ sql }) => sql.includes("SET estado = 'utilizada'")),
      true
    );
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('reservation links an owned vehicle to the selected space and prevents duplicate arrivals', async () => {
  const statements = [];
  const transactions = [];
  const originalGetConnection = pool.getConnection;
  const connection = {
    async beginTransaction() {
      transactions.push('begin');
    },
    async execute(sql, values) {
      statements.push({ sql, values });
      if (sql.includes('SELECT ? > CURRENT_TIMESTAMP')) {
        return [[{ is_future: 1 }]];
      }
      if (sql.includes('SELECT id, tipo FROM vehiculos')) {
        return [[{ id: 3, tipo: 'auto' }]];
      }
      if (sql.includes('SELECT id FROM espacios')) {
        return [[{ id: 6 }]];
      }
      if (sql.includes('SELECT id FROM reservas')) {
        return [[]];
      }
      if (sql.includes('INSERT INTO reservas')) {
        return [{ insertId: 31 }];
      }
      return [[]];
    },
    async commit() {
      transactions.push('commit');
    },
    async rollback() {
      transactions.push('rollback');
    },
    release() {
      transactions.push('release');
    }
  };
  pool.getConnection = async () => connection;

  try {
    const reservation = await operationsModel.createReservation({
      userId: 9,
      vehicleId: 3,
      parkingId: 2,
      spaceId: 6,
      dateTime: '2030-01-02 10:30:00'
    });
    assert.deepEqual(reservation, { id: 31 });
    assert.deepEqual(transactions, ['begin', 'commit', 'release']);
    assert.deepEqual(
      statements.find(({ sql }) => sql.includes('INSERT INTO reservas')).values,
      [9, 3, 2, 6, '2030-01-02 10:30:00']
    );
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('reservation rolls back if another active reservation already uses the exact arrival time', async () => {
  const statements = [];
  const transactions = [];
  const originalGetConnection = pool.getConnection;
  const connection = {
    async beginTransaction() {
      transactions.push('begin');
    },
    async execute(sql) {
      statements.push(sql);
      if (sql.includes('SELECT ? > CURRENT_TIMESTAMP')) {
        return [[{ is_future: 1 }]];
      }
      if (sql.includes('SELECT id, tipo FROM vehiculos')) {
        return [[{ id: 3, tipo: 'auto' }]];
      }
      if (sql.includes('SELECT id FROM espacios')) {
        return [[{ id: 6 }]];
      }
      if (sql.includes('SELECT id FROM reservas')) {
        return [[{ id: 30 }]];
      }
      return [[]];
    },
    async commit() {
      transactions.push('commit');
    },
    async rollback() {
      transactions.push('rollback');
    },
    release() {
      transactions.push('release');
    }
  };
  pool.getConnection = async () => connection;

  try {
    await assert.rejects(
      operationsModel.createReservation({
        userId: 9,
        vehicleId: 3,
        parkingId: 2,
        spaceId: 6,
        dateTime: '2030-01-02 10:30:00'
      }),
      /ya tiene una reserva/
    );
    assert.deepEqual(transactions, ['begin', 'rollback', 'release']);
    assert.equal(statements.some((sql) => sql.includes('INSERT INTO reservas')), false);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('check-out creates the invoice, closes the movement, and frees the space atomically', async () => {
  const statements = [];
  const transactions = [];
  const originalGetConnection = pool.getConnection;
  const connection = {
    async beginTransaction() {
      transactions.push('begin');
    },
    async execute(sql, values) {
      statements.push({ sql, values });
      if (sql.includes('JOIN vehiculos')) {
        return [[{
          id: 11,
          vehiculo_id: 3,
          espacio_id: 6,
          tipo: 'moto',
          hora_entrada: '2026-11-25 10:00:00'
        }]];
      }
      if (sql.includes('SELECT id FROM facturas')) {
        return [[]];
      }
      if (sql.includes('SELECT precio FROM tarifas')) {
        return [[{ precio: '16.75' }]];
      }
      if (sql.includes('AS billed_hours')) {
        return [[{ billed_hours: 2 }]];
      }
      if (sql.includes('INSERT INTO facturas')) {
        return [{ insertId: 22 }];
      }
      return [{ affectedRows: 1 }];
    },
    async commit() {
      transactions.push('commit');
    },
    async rollback() {
      transactions.push('rollback');
    },
    release() {
      transactions.push('release');
    }
  };
  pool.getConnection = async () => connection;

  try {
    const checkout = await operationsModel.checkOut({
      movementId: 11,
      paymentMethod: 'tarjeta'
    });
    assert.deepEqual(checkout, { invoiceId: 22, total: '33.50', billedHours: 2 });
    assert.deepEqual(transactions, ['begin', 'commit', 'release']);
    assert.deepEqual(
      statements.find(({ sql }) => sql.includes('INSERT INTO facturas')).values,
      [11, '33.50', 'tarjeta']
    );
    assert.equal(statements.some(({ sql }) => sql.includes("SET estado = 'disponible'")), true);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});
