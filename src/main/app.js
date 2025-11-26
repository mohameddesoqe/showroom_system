/**
 * Application initialization and context
 * @module main/app
 */

const path = require('path');
const fs = require('fs').promises;
const { DatabaseManager } = require('./database/DatabaseManager');
const { ConfigManager } = require('./config/ConfigManager');
const { SchedulerService } = require('./services/SchedulerService');
const { NetworkManager } = require('./network/NetworkManager');
const { BackupService } = require('./services/BackupService');
const { SyncService } = require('./services/SyncService');
const { AuthService } = require('./services/AuthService');
const { UserRepository } = require('./repositories/UserRepository');
const { EmployeeRepository } = require('./repositories/EmployeeRepository');
const { CarRepository } = require('./repositories/CarRepository');
const { BillRepository } = require('./repositories/BillRepository');
const { ChangeLogRepository } = require('./repositories/ChangeLogRepository');
const { BackupRepository } = require('./repositories/BackupRepository');

/**
 * Initialize application and create context
 * @returns {Promise<Object>} Application context
 */
async function initializeApp() {
  console.info('Creating application context...');

  // Initialize configuration
  const configManager = new ConfigManager();
  await configManager.load();
  const config = configManager.getConfig();

  // Ensure data directory exists
  const dataDir = configManager.resolveDataPath(config.app.dataDirectory);
  await fs.mkdir(dataDir, { recursive: true });

  const backupDir = configManager.resolveDataPath(config.app.backupDirectory);
  await fs.mkdir(backupDir, { recursive: true });

  // Initialize database
  const dbPath = configManager.resolveDataPath(config.app.dbPath);
  const dbManager = new DatabaseManager(dbPath);
  await dbManager.initialize();
  const db = dbManager.getDatabase();

  // Initialize repositories
  const repositories = {
    users: new UserRepository(db, config),
    employees: new EmployeeRepository(db, config),
    cars: new CarRepository(db, config),
    bills: new BillRepository(db, config),
    changeLog: new ChangeLogRepository(db, config),
    backups: new BackupRepository(db, config),
  };

  // Initialize services
  const authService = new AuthService(repositories.users, repositories.employees, config);
  const backupService = new BackupService(dbManager, repositories.backups, config);
  const syncService = new SyncService(repositories.changeLog, config);
  const networkManager = new NetworkManager(config, authService, repositories);
  const schedulerService = new SchedulerService(
    config,
    backupService,
    syncService,
    networkManager
  );

  // Start scheduler
  await schedulerService.start();

  // Application context
  const context = {
    config,
    configManager,
    dbManager,
    db,
    repositories,
    services: {
      auth: authService,
      backup: backupService,
      sync: syncService,
      scheduler: schedulerService,
    },
    network: networkManager,
    cleanup: async () => {
      console.info('Cleaning up application...');
      await schedulerService.stop();
      await networkManager.shutdown();
      await dbManager.close();
    },
  };

  console.info('Application context created successfully');
  return context;
}

module.exports = { initializeApp };

