/**
 * Jest test setup
 */

import '@testing-library/jest-dom';

// Mock electron API
global.electronAPI = {
  login: jest.fn(),
  logout: jest.fn(),
  getCurrentUser: jest.fn(),
  activateAdmin: jest.fn(),
  getUsers: jest.fn(),
  createUser: jest.fn(),
  deleteUser: jest.fn(),
  updateUser: jest.fn(),
  getEmployees: jest.fn(),
  createEmployee: jest.fn(),
  deleteEmployee: jest.fn(),
  updateEmployee: jest.fn(),
  getCars: jest.fn(),
  getCarById: jest.fn(),
  createCar: jest.fn(),
  updateCar: jest.fn(),
  deleteCar: jest.fn(),
  updateCarStatus: jest.fn(),
  getBills: jest.fn(),
  createBill: jest.fn(),
  generatePDF: jest.fn(),
  getConfig: jest.fn(),
  updateConfig: jest.fn(),
  getBackups: jest.fn(),
  createBackup: jest.fn(),
  restoreBackup: jest.fn(),
  getSyncStatus: jest.fn(),
  pushNow: jest.fn(),
  getNetworkMode: jest.fn(),
  getConnectedClients: jest.fn(),
  discoverHost: jest.fn(),
  connectToHost: jest.fn(),
};

