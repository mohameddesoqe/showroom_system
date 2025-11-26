/**
 * IPC Service
 * Manages IPC communication between main and renderer processes
 * Implements validation and security for IPC handlers
 */

const Ajv = require('ajv');

const ajv = new Ajv();

/**
 * IPCService class
 * Handles IPC channel registration and validation
 */
class IPCService {
  /**
   * Creates an IPCService instance
   * @param {Object} ipcMain - Electron ipcMain instance
   * @param {Object} services - Application services
   */
  constructor(ipcMain, services) {
    this.ipcMain = ipcMain;
    this.services = services;
    this.handlers = new Map();
  }

  /**
   * Initialize IPC handlers
   * @returns {void}
   */
  initialize() {
    // Auth handlers
    this.registerHandler('auth:login', this.handleLogin.bind(this), {
      type: 'object',
      properties: {
        username: { type: 'string' },
        password: { type: 'string' },
      },
      required: ['username', 'password'],
    });

    this.registerHandler('auth:logout', this.handleLogout.bind(this));
    this.registerHandler('auth:getCurrentUser', this.handleGetCurrentUser.bind(this));
    this.registerHandler('auth:activateAdmin', this.handleActivateAdmin.bind(this), {
      type: 'object',
      properties: {
        credential: { type: 'string' },
      },
      required: ['credential'],
    });

    // User handlers
    this.registerHandler('users:list', this.handleUsersList.bind(this));
    this.registerHandler('users:create', this.handleUsersCreate.bind(this));
    this.registerHandler('users:update', this.handleUsersUpdate.bind(this));
    this.registerHandler('users:delete', this.handleUsersDelete.bind(this));

    // Employee handlers
    this.registerHandler('employees:list', this.handleEmployeesList.bind(this));
    this.registerHandler('employees:create', this.handleEmployeesCreate.bind(this));
    this.registerHandler('employees:update', this.handleEmployeesUpdate.bind(this));
    this.registerHandler('employees:delete', this.handleEmployeesDelete.bind(this));

    // Car handlers
    this.registerHandler('cars:list', this.handleCarsList.bind(this));
    this.registerHandler('cars:get', this.handleCarsGet.bind(this));
    this.registerHandler('cars:create', this.handleCarsCreate.bind(this));
    this.registerHandler('cars:update', this.handleCarsUpdate.bind(this));
    this.registerHandler('cars:delete', this.handleCarsDelete.bind(this));

    // Bill handlers
    this.registerHandler('bills:list', this.handleBillsList.bind(this));
    this.registerHandler('bills:create', this.handleBillsCreate.bind(this));
    this.registerHandler('bills:print', this.handleBillsPrint.bind(this));

    // Config handlers
    this.registerHandler('config:get', this.handleConfigGet.bind(this));
    this.registerHandler('config:update', this.handleConfigUpdate.bind(this));

    // Network handlers
    this.registerHandler('network:getHostStatus', this.handleGetHostStatus.bind(this));
    this.registerHandler('network:discoverHost', this.handleDiscoverHost.bind(this));
    this.registerHandler('network:connectToHost', this.handleConnectToHost.bind(this));
    this.registerHandler('network:getConnectedClients', this.handleGetConnectedClients.bind(this));

    // Backup handlers
    this.registerHandler('backup:list', this.handleBackupList.bind(this));
    this.registerHandler('backup:create', this.handleBackupCreate.bind(this));
    this.registerHandler('backup:restore', this.handleBackupRestore.bind(this));

    // Sync handlers
    this.registerHandler('sync:status', this.handleSyncStatus.bind(this));
    this.registerHandler('sync:push', this.handleSyncPush.bind(this));

    console.log('IPC Service initialized with', this.handlers.size, 'handlers');
  }

  /**
   * Register an IPC handler with optional schema validation
   * @param {string} channel - IPC channel name
   * @param {Function} handler - Handler function
   * @param {Object} schema - Optional JSON schema for validation
   * @returns {void}
   */
  registerHandler(channel, handler, schema = null) {
    const wrappedHandler = async (_event, data) => {
      try {
        // Validate data if schema provided
        if (schema && data !== undefined) {
          const validate = ajv.compile(schema);
          const valid = validate(data);

          if (!valid) {
            return {
              success: false,
              error: `Invalid request data: ${ajv.errorsText(validate.errors)}`,
            };
          }
        }

        // Execute handler
        const result = await handler(data);
        return result;
      } catch (error) {
        console.error(`Error in IPC handler ${channel}:`, error);
        return {
          success: false,
          error: error.message || 'Internal server error',
        };
      }
    };

    this.ipcMain.handle(channel, wrappedHandler);
    this.handlers.set(channel, { handler, schema });
  }

  /**
   * Handle login
   * @param {Object} data - Login data
   * @returns {Promise<Object>} Login result
   */
  async handleLogin(data) {
    try {
      const result = await this.services.auth.login(data.username, data.password);
      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Handle logout
   * @returns {Promise<Object>} Logout result
   */
  async handleLogout() {
    try {
      const result = await this.services.auth.logout();
      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Handle get current user
   * @returns {Promise<Object>} Current user
   */
  async handleGetCurrentUser() {
    const user = this.services.auth.getCurrentUser();
    return user;
  }

  /**
   * Handle admin activation
   * @param {Object} data - Activation data
   * @returns {Promise<Object>} Activation result
   */
  async handleActivateAdmin(data) {
    try {
      const result = await this.services.auth.activateAdminHost(data.credential);
      return result;
    } catch (error) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  // User handlers
  async handleUsersList() {
    this.services.auth.requirePermission('users:read');
    const users = this.services.repositories.userRepository.getAllUsers();
    return { success: true, data: users };
  }

  async handleUsersCreate(data) {
    this.services.auth.requirePermission('users:create');
    const user = this.services.repositories.userRepository.createUser(data);
    return { success: true, data: user };
  }

  async handleUsersUpdate(data) {
    this.services.auth.requirePermission('users:update');
    const user = this.services.repositories.userRepository.updateUser(data.id, data);
    return { success: true, data: user };
  }

  async handleUsersDelete(data) {
    this.services.auth.requirePermission('users:delete');
    const result = this.services.repositories.userRepository.deleteUser(data.id);
    return { success: result };
  }

  // Employee handlers
  async handleEmployeesList() {
    this.services.auth.requirePermission('employees:read');
    const employees = this.services.repositories.employeeRepository.getAllEmployees();
    return { success: true, data: employees };
  }

  async handleEmployeesCreate(data) {
    this.services.auth.requirePermission('employees:create');
    const employee = this.services.repositories.employeeRepository.createEmployee(data);
    return { success: true, data: employee };
  }

  async handleEmployeesUpdate(data) {
    this.services.auth.requirePermission('employees:update');
    const employee = this.services.repositories.employeeRepository.updateEmployee(data.id, data);
    return { success: true, data: employee };
  }

  async handleEmployeesDelete(data) {
    this.services.auth.requirePermission('employees:delete');
    const result = this.services.repositories.employeeRepository.deleteEmployee(data.id);
    return { success: result };
  }

  // Car handlers
  async handleCarsList() {
    this.services.auth.requirePermission('cars:read');
    const cars = this.services.repositories.carRepository.getAllCars();
    return { success: true, data: cars };
  }

  async handleCarsGet(data) {
    this.services.auth.requirePermission('cars:read');
    const car = this.services.repositories.carRepository.getCarById(data.id);
    return { success: true, data: car };
  }

  async handleCarsCreate(data) {
    this.services.auth.requirePermission('cars:create');
    const car = this.services.repositories.carRepository.createCar(data);
    return { success: true, data: car };
  }

  async handleCarsUpdate(data) {
    this.services.auth.requirePermission('cars:update');
    const car = this.services.repositories.carRepository.updateCar(data.id, data);
    return { success: true, data: car };
  }

  async handleCarsDelete(data) {
    this.services.auth.requirePermission('cars:delete');
    const result = this.services.repositories.carRepository.deleteCar(data.id);
    return { success: result };
  }

  // Bill handlers
  async handleBillsList() {
    this.services.auth.requirePermission('bills:read');
    const bills = this.services.repositories.billRepository.getBillsWithDetails();
    return { success: true, data: bills };
  }

  async handleBillsCreate(data) {
    this.services.auth.requirePermission('bills:create');
    const bill = this.services.repositories.billRepository.createBill(data);
    
    // Generate PDF for the bill
    const billWithDetails = this.services.repositories.billRepository.getBillWithDetails(bill.id);
    try {
      await this.services.pdf.generateBill(billWithDetails);
    } catch (error) {
      console.error('Failed to generate bill PDF:', error);
      // Don't fail the bill creation if PDF generation fails
    }
    
    return { success: true, data: bill };
  }

  async handleBillsPrint(data) {
    this.services.auth.requirePermission('bills:print');
    const { billId } = data;
    
    // Get bill with details
    const bill = this.services.repositories.billRepository.getBillWithDetails(billId);
    if (!bill) {
      return { success: false, error: 'Bill not found' };
    }
    
    // Check if PDF exists, if not generate it
    if (!this.services.pdf.billPDFExists(bill.bill_no)) {
      await this.services.pdf.generateBill(bill);
    }
    
    // Print (open with default viewer)
    const pdfPath = this.services.pdf.getBillPDFPath(bill.bill_no);
    await this.services.pdf.printBill(pdfPath);
    
    return { success: true, message: 'Bill opened for printing' };
  }

  // Config handlers
  async handleConfigGet() {
    this.services.auth.requirePermission('config:read');
    const config = this.services.config.getAll();
    return { success: true, data: config };
  }

  async handleConfigUpdate(data) {
    this.services.auth.requirePermission('config:update');
    Object.keys(data).forEach((key) => {
      this.services.config.set(key, data[key]);
    });
    this.services.config.save();
    return { success: true };
  }

  // Network handlers
  async handleGetHostStatus() {
    const machineInfo = this.services.auth.getMachineInfo();
    return { success: true, data: machineInfo };
  }

  async handleDiscoverHost() {
    try {
      const host = await this.services.network.discoverAdminHost();
      if (host) {
        return { 
          success: true, 
          host: `${host.address}:${host.port}`,
          data: host,
        };
      } else {
        return { 
          success: false, 
          error: 'No admin host found on network',
        };
      }
    } catch (error) {
      return { 
        success: false, 
        error: error.message,
      };
    }
  }

  async handleConnectToHost(data) {
    try {
      const { host } = data;
      if (!host) {
        throw new Error('Host address is required');
      }

      // Save remote host
      this.services.repositories.appStateRepository.setRemoteHost(host);
      
      return { success: true, message: 'Connected to admin host' };
    } catch (error) {
      return { 
        success: false, 
        error: error.message,
      };
    }
  }

  async handleGetConnectedClients() {
    this.services.auth.requirePermission('network:read');
    const clients = this.services.network.getConnectedClients();
    return { success: true, data: clients };
  }

  // Backup handlers
  async handleBackupList() {
    this.services.auth.requirePermission('backup:read');
    const backups = this.services.backup.getBackups();
    return { success: true, data: backups };
  }

  async handleBackupCreate() {
    this.services.auth.requirePermission('backup:create');
    const result = await this.services.scheduler.triggerManualBackupAndSync();
    return result;
  }

  async handleBackupRestore(data) {
    this.services.auth.requirePermission('backup:restore');
    const { backupPath } = data;
    const result = await this.services.backup.restoreBackup(backupPath);
    return result;
  }

  // Sync handlers
  async handleSyncStatus() {
    this.services.auth.requirePermission('sync:read');
    const status = this.services.sync.getSyncStatus();
    return { success: true, data: status };
  }

  async handleSyncPush() {
    this.services.auth.requirePermission('sync:push');
    const result = await this.services.sync.pushChanges();
    return result;
  }
}

module.exports = IPCService;

