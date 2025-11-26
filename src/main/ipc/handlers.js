/**
 * IPC Handlers
 * @module main/ipc/handlers
 */

/**
 * Get all IPC handlers
 * @param {Object} context - Application context
 * @returns {Object} Handler functions mapped to channels
 */
function getIPCHandlers(context) {
  const { repositories, services, network, configManager } = context;

  return {
    // Auth handlers
    'auth:login': async ({ username, password, userType }) => {
      return await services.auth.login(username, password, userType);
    },

    'auth:logout': async () => {
      return await services.auth.logout();
    },

    'auth:getCurrentUser': async () => {
      return services.auth.getCurrentUser();
    },

    'auth:activateAdmin': async ({ username, password }) => {
      return await services.auth.activateAdmin(username, password);
    },

    // User handlers
    'users:getAll': async () => {
      return repositories.users.getAllUsers();
    },

    'users:create': async (userData) => {
      const userId = await repositories.users.createUser(userData);
      return repositories.users.getUserById(userId);
    },

    'users:delete': async ({ userId }) => {
      return repositories.users.delete(userId);
    },

    'users:update': async (userData) => {
      return repositories.users.update(userData.id, userData);
    },

    // Employee handlers
    'employees:getAll': async () => {
      return repositories.employees.getAllEmployees();
    },

    'employees:create': async (employeeData) => {
      const employeeId = await repositories.employees.createEmployee(employeeData);
      return repositories.employees.getEmployeeById(employeeId);
    },

    'employees:delete': async ({ employeeId }) => {
      return repositories.employees.delete(employeeId);
    },

    'employees:update': async (employeeData) => {
      return repositories.employees.update(employeeData.id, employeeData);
    },

    // Car handlers
    'cars:getAll': async (filters) => {
      return repositories.cars.getAllCars(filters || {});
    },

    'cars:getById': async ({ carId }) => {
      return repositories.cars.getCarById(carId);
    },

    'cars:create': async (carData) => {
      const carId = repositories.cars.createCar(carData);
      return repositories.cars.getCarById(carId);
    },

    'cars:update': async (carData) => {
      const { id, ...updateData } = carData;
      repositories.cars.updateCar(id, updateData);
      return repositories.cars.getCarById(id);
    },

    'cars:delete': async ({ carId }) => {
      return repositories.cars.delete(carId);
    },

    'cars:updateStatus': async ({ carId, status }) => {
      repositories.cars.updateStatus(carId, status);
      return repositories.cars.getCarById(carId);
    },

    // Bill handlers
    'bills:getAll': async (filters) => {
      return repositories.bills.getBillsWithDetails(filters || {});
    },

    'bills:create': async (billData) => {
      const billId = repositories.bills.createBill(billData);
      
      // Update car status to sold
      if (billData.car_id) {
        repositories.cars.updateStatus(billData.car_id, 'sold');
      }
      
      return repositories.bills.getBillById(billId);
    },

    'bills:generatePDF': async ({ billId }) => {
      const { PDFService } = require('../services/PDFService');
      const pdfService = new PDFService(repositories.bills, repositories.cars);
      return await pdfService.generateBillPDF(billId);
    },

    // Config handlers
    'config:get': async () => {
      return configManager.getConfig();
    },

    'config:update': async (updates) => {
      await configManager.update(updates);
      return configManager.getConfig();
    },

    // Backup handlers
    'backups:getAll': async () => {
      return repositories.backups.getRecentBackups();
    },

    'backups:create': async () => {
      return await services.backup.createBackup();
    },

    'backups:restore': async ({ backupId }) => {
      return await services.backup.restoreBackup(backupId);
    },

    // Sync handlers
    'sync:getStatus': async () => {
      return services.sync.getStatus();
    },

    'sync:pushNow': async () => {
      return await services.sync.pushChanges();
    },

    // Network handlers
    'network:getMode': async () => {
      return network.getMode();
    },

    'network:getClients': async () => {
      return network.getConnectedClients();
    },

    'network:discoverHost': async () => {
      return await network.discoverHost();
    },

    'network:connectToHost': async (hostInfo) => {
      return await network.connectToHost(hostInfo);
    },
  };
}

module.exports = { getIPCHandlers };

