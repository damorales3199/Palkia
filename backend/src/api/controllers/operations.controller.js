const operationsModel = require('../../models/operations.model');
const portalModel = require('../../models/portal.model');

function handleError(error, res, next) {
  if (error instanceof operationsModel.OperationError) {
    res.status(error.statusCode).json({ message: error.message });
    return;
  }
  if (error.code === 'ER_DUP_ENTRY') {
    res.status(409).json({ message: 'Ya existe un registro con esos datos.' });
    return;
  }
  next(error);
}

function action(handler, successStatus = 200) {
  return async function handleAction(req, res, next) {
    try {
      req.body = req.body || {};
      const result = await handler(req);
      res.status(successStatus).json(result);
    } catch (error) {
      handleError(error, res, next);
    }
  };
}

function requiredId(value, label) {
  return operationsModel.assertPositiveId(value, label);
}

function normalizeDateTime(value) {
  if (typeof value !== 'string') {
    throw new operationsModel.OperationError('Selecciona una fecha y hora válidas.');
  }

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) {
    throw new operationsModel.OperationError('Selecciona una fecha y hora válidas.');
  }

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));

  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() + 1 !== month
    || date.getUTCDate() !== day
    || hour > 23
    || minute > 59
  ) {
    throw new operationsModel.OperationError('Selecciona una fecha y hora válidas.');
  }

  return `${yearText}-${monthText}-${dayText} ${hourText}:${minuteText}:00`;
}

const createVehicle = action(async (req) => {
  const plate = typeof req.body.plate === 'string' ? req.body.plate.trim().toUpperCase() : '';
  const type = req.body.type;
  const brand = typeof req.body.brand === 'string' ? req.body.brand.trim() : '';
  const model = typeof req.body.model === 'string' ? req.body.model.trim() : '';
  if (!/^[A-Z0-9-]{4,10}$/.test(plate)) {
    throw new operationsModel.OperationError('La placa debe tener entre 4 y 10 letras, números o guiones.');
  }
  if (!['moto', 'auto'].includes(type)) {
    throw new operationsModel.OperationError('Selecciona un tipo de vehículo válido.');
  }
  if (brand.length < 1 || brand.length > 80) {
    throw new operationsModel.OperationError('La marca debe tener entre 1 y 80 caracteres.');
  }
  if (model.length < 1 || model.length > 100) {
    throw new operationsModel.OperationError('El modelo debe tener entre 1 y 100 caracteres.');
  }

  return {
    vehicle: await operationsModel.createVehicle({
      userId: req.currentUser.id,
      plate,
      type,
      brand,
      model
    })
  };
}, 201);

const deleteVehicle = action(async (req) => {
  const removed = await operationsModel.deleteVehicle({
    userId: req.currentUser.id,
    vehicleId: requiredId(req.params.id, 'El identificador del vehículo')
  });
  if (!removed) {
    throw new operationsModel.OperationError('No se encontró ese vehículo en tu cuenta.', 404);
  }
  return { message: 'Vehículo eliminado.' };
});

const createReservation = action(async (req) => ({
  reservation: await operationsModel.createReservation({
    userId: req.currentUser.id,
    vehicleId: requiredId(req.body.vehicleId, 'El vehículo'),
    parkingId: requiredId(req.body.parkingId, 'El parqueadero'),
    spaceId: requiredId(req.body.spaceId, 'El espacio'),
    dateTime: normalizeDateTime(req.body.dateTime)
  })
}), 201);

const cancelReservation = action(async (req) => {
  const cancelled = await operationsModel.cancelReservation({
    userId: req.currentUser.id,
    reservationId: requiredId(req.params.id, 'El identificador de la reserva')
  });
  if (!cancelled) {
    throw new operationsModel.OperationError('No se encontró esa reserva en tu cuenta.', 404);
  }
  return { message: 'Reserva cancelada.' };
});

const checkIn = action(async (req) => ({
  movement: await operationsModel.checkIn({
    vehicleId: requiredId(req.body.vehicleId, 'El vehículo'),
    parkingId: requiredId(req.body.parkingId, 'El parqueadero'),
    spaceId: requiredId(req.body.spaceId, 'El espacio')
  })
}), 201);

const checkOut = action(async (req) => {
  const movementId = requiredId(req.params.id, 'El identificador del movimiento');
  const paymentMethod = req.body.paymentMethod;
  if (!['efectivo', 'tarjeta', 'transferencia'].includes(paymentMethod)) {
    throw new operationsModel.OperationError('Selecciona un método de pago válido.');
  }

  return {
    invoice: await operationsModel.checkOut({ movementId, paymentMethod })
  };
});

const createIncident = action(async (req) => {
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  if (description.length < 5 || description.length > 2000) {
    throw new operationsModel.OperationError('La descripción debe tener entre 5 y 2000 caracteres.');
  }

  return {
    incident: await operationsModel.createIncident({
      parkingId: requiredId(req.body.parkingId, 'El parqueadero'),
      description
    })
  };
}, 201);

const createTariff = action(async (req) => {
  const type = req.body.type;
  const price = typeof req.body.price === 'string' ? req.body.price.trim() : '';
  if (!['moto', 'auto'].includes(type)) {
    throw new operationsModel.OperationError('Selecciona un tipo de vehículo válido.');
  }
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(price) || Number(price) <= 0) {
    throw new operationsModel.OperationError('Ingresa una tarifa mayor que cero con hasta dos decimales.');
  }

  return {
    tariff: await operationsModel.createTariff({ type, price })
  };
});

const createParking = action(async (req) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const address = typeof req.body.address === 'string' ? req.body.address.trim() : '';
  const motorcycleSpaces = Number(req.body.motorcycleSpaces);
  const carSpaces = Number(req.body.carSpaces);
  if (!name || name.length > 100 || !address || address.length > 255) {
    throw new operationsModel.OperationError('Ingresa un nombre y una dirección válidos.');
  }
  if (
    !Number.isSafeInteger(motorcycleSpaces)
    || !Number.isSafeInteger(carSpaces)
    || motorcycleSpaces < 0
    || carSpaces < 0
    || motorcycleSpaces + carSpaces < 1
    || motorcycleSpaces + carSpaces > 500
  ) {
    throw new operationsModel.OperationError('Configura entre 1 y 500 espacios en total.');
  }

  return {
    parking: await operationsModel.createParking({
      name,
      address,
      motorcycleSpaces,
      carSpaces
    })
  };
}, 201);

const getSpacesMap = action(async (req) => {
  const staffRoles = ['operador', 'vigilante', 'supervisor', 'administrador'];
  const includePrivateDetails = staffRoles.includes(req.currentUser.role);
  const includeVehicles = req.currentUser.role === 'operador';
  return portalModel.getSpacesMap({ includePrivateDetails, includeVehicles });
});

const getPublicOccupancy = action(async () => (
  portalModel.getSpacesMap({ includePrivateDetails: false, includeVehicles: false })
));

module.exports = {
  createVehicle,
  deleteVehicle,
  createReservation,
  cancelReservation,
  checkIn,
  checkOut,
  createIncident,
  createTariff,
  createParking,
  getSpacesMap,
  getPublicOccupancy,
  normalizeDateTime
};
