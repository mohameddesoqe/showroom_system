/**
 * IPC Message Validator
 * @module main/ipc/validator
 */

const Ajv = require('ajv');
const ajv = new Ajv();

/**
 * Schemas for IPC messages
 */
const schemas = {
  'auth:login': {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      password: { type: 'string', minLength: 1 },
      userType: { type: 'string', enum: ['admin', 'employee', 'user'] },
    },
    required: ['username', 'password', 'userType'],
    additionalProperties: false,
  },

  'auth:activateAdmin': {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      password: { type: 'string', minLength: 1 },
    },
    required: ['username', 'password'],
    additionalProperties: false,
  },

  'users:create': {
    type: 'object',
    properties: {
      username: { type: 'string', minLength: 1 },
      password: { type: 'string', minLength: 8 },
      role: { type: 'string', enum: ['admin', 'user'] },
    },
    required: ['username', 'password'],
    additionalProperties: false,
  },

  'users:delete': {
    type: 'object',
    properties: {
      userId: { type: 'string', minLength: 1 },
    },
    required: ['userId'],
    additionalProperties: false,
  },

  'employees:create': {
    type: 'object',
    properties: {
      name: { type: 'string', minLength: 1 },
      username: { type: 'string', minLength: 1 },
      password: { type: 'string', minLength: 8 },
    },
    required: ['name', 'username', 'password'],
    additionalProperties: false,
  },

  'employees:delete': {
    type: 'object',
    properties: {
      employeeId: { type: 'string', minLength: 1 },
    },
    required: ['employeeId'],
    additionalProperties: false,
  },

  'cars:create': {
    type: 'object',
    properties: {
      vin: { type: 'string', minLength: 1 },
      make: { type: 'string', minLength: 1 },
      model: { type: 'string', minLength: 1 },
      year: { type: 'integer', minimum: 1900, maximum: 2100 },
      status: { type: 'string', enum: ['available', 'reserved', 'sold'] },
      attributes: { type: 'object' },
    },
    required: ['vin', 'make', 'model', 'year'],
    additionalProperties: false,
  },

  'cars:updateStatus': {
    type: 'object',
    properties: {
      carId: { type: 'string', minLength: 1 },
      status: { type: 'string', enum: ['available', 'reserved', 'sold'] },
    },
    required: ['carId', 'status'],
    additionalProperties: false,
  },

  'bills:create': {
    type: 'object',
    properties: {
      car_id: { type: 'string', minLength: 1 },
      buyer_id: { type: 'string' },
      employee_id: { type: 'string' },
      amount: { type: 'number', minimum: 0 },
      items: { type: 'array' },
    },
    required: ['car_id', 'amount'],
    additionalProperties: false,
  },

  'network:connectToHost': {
    type: 'object',
    properties: {
      host: { type: 'string', minLength: 1 },
      port: { type: 'integer', minimum: 1, maximum: 65535 },
    },
    required: ['host', 'port'],
    additionalProperties: false,
  },
};

/**
 * Validate IPC message
 * @param {string} channel - IPC channel name
 * @param {*} data - Data to validate
 * @returns {Object} Validation result
 */
function validateIPCMessage(channel, data) {
  const schema = schemas[channel];

  if (!schema) {
    // No schema defined, allow
    return { valid: true };
  }

  const validate = ajv.compile(schema);
  const valid = validate(data);

  return {
    valid,
    errors: valid ? null : validate.errors,
  };
}

module.exports = { validateIPCMessage };

