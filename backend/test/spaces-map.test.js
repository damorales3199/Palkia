const assert = require('node:assert/strict');
const { test } = require('node:test');
const portalModel = require('../src/models/portal.model');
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

test('getSpacesMap returns lots, spaces, hourlyRates, and vehicles when requested', async () => {
  const originalExecute = pool.execute;
  const queries = [];

  pool.execute = async (sql) => {
    queries.push(sql);
    if (sql.includes('FROM parqueaderos')) {
      return [[{ id: 1, nombre: 'Sede Norte', direccion: 'Av 1', capacidad_total: 2, capacidad_motos: 1, capacidad_autos: 1 }]];
    }
    if (sql.includes('FROM espacios')) {
      return [[{ id: 10, parqueadero_id: 1, tipo: 'auto', estado: 'ocupado', placa: 'ABC123' }]];
    }
    if (sql.includes('FROM tarifas')) {
      return [[{ tipo_vehiculo: 'auto', precio: '4500.00' }]];
    }
    if (sql.includes('FROM vehiculos')) {
      return [[{ id: 5, placa: 'XYZ999', tipo: 'moto', marca: 'Yamaha', modelo: 'FZ' }]];
    }
    return [[]];
  };

  try {
    const result = await portalModel.getSpacesMap({ includePrivateDetails: true, includeVehicles: true });
    assert.equal(result.lots.length, 1);
    assert.equal(result.spaces[0].placa, 'ABC123');
    assert.equal(result.hourlyRates.auto, 4500);
    assert.equal(result.availableVehicles.length, 1);
    assert.ok(queries.some((q) => q.includes('ingresos_salidas AS active_mov')));
  } finally {
    pool.execute = originalExecute;
  }
});

test('getPublicOccupancy omits private details and vehicles', async () => {
  const originalExecute = pool.execute;
  const queries = [];

  pool.execute = async (sql) => {
    queries.push(sql);
    if (sql.includes('FROM parqueaderos')) {
      return [[{ id: 1, nombre: 'Sede Centro', direccion: 'Cra 7', capacidad_total: 1, capacidad_motos: 0, capacidad_autos: 1 }]];
    }
    if (sql.includes('FROM espacios')) {
      return [[{ id: 1, parqueadero_id: 1, tipo: 'auto', estado: 'disponible', placa: null }]];
    }
    return [[]];
  };

  const response = responseRecorder();
  try {
    await operationsController.getPublicOccupancy({}, response, (err) => { throw err; });
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.spaces[0].placa, null);
    assert.equal(response.body.availableVehicles.length, 0);
    assert.ok(!queries.some((q) => q.includes('ingresos_salidas AS active_mov')));
  } finally {
    pool.execute = originalExecute;
  }
});
