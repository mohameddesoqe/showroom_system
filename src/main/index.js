/**
 * Electron main process entry point
 * Manages the application lifecycle, window creation, and core services
 */

const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Import core services
const ConfigService = require('./services/ConfigService');
const DatabaseService = require('./services/DatabaseService');
const IPCService = require('./services/IPCService');
const SchedulerService = require('./services/SchedulerService');
const AuthService = require('./services/AuthService');
const NetworkService = require('./services/NetworkService');
const PDFService = require('./services/PDFService');
const BackupService = require('./services/BackupService');
const SyncService = require('./services/SyncService');

// Import repositories
const ChangeLogRepository = require('./repositories/ChangeLogRepository');
const UserRepository = require('./repositories/UserRepository');
const EmployeeRepository = require('./repositories/EmployeeRepository');
const CarRepository = require('./repositories/CarRepository');
const BillRepository = require('./repositories/BillRepository');
const BackupRepository = require('./repositories/BackupRepository');
const AppStateRepository = require('./repositories/AppStateRepository');

let mainWindow = null;
let services = {};

/**
 * Get application data directory
 * @returns {string} Path to app data directory
 */
function getAppDataPath() {
  const appDataPath = path.join(app.getPath('appData'), 'CarShowroom');
  if (!fs.existsSync(appDataPath)) {
    fs.mkdirSync(appDataPath, { recursive: true });
  }
  return appDataPath;
}

/**
 * Initialize core services
 * @returns {Promise<void>}
 */
async function initializeServices() {
  try {
    const appDataPath = getAppDataPath();
    
    // Initialize configuration service
    services.config = new ConfigService(path.join(__dirname, '../../config/default.json'));
    
    // Initialize database service
    const dbPath = path.join(appDataPath, services.config.get('database.filename'));
    services.database = new DatabaseService(dbPath);
    await services.database.initialize();
    
    const db = services.database.getDb();
    
    // Initialize repositories
    const changeLogRepository = new ChangeLogRepository(db);
    const maxUsers = services.config.get('app.maxUsers', 5);
    const maxEmployees = services.config.get('app.maxEmployees', 4);
    
    services.repositories = {
      changeLogRepository,
      userRepository: new UserRepository(db, changeLogRepository, maxUsers),
      employeeRepository: new EmployeeRepository(db, changeLogRepository, maxEmployees),
      carRepository: new CarRepository(db, changeLogRepository),
      billRepository: new BillRepository(db, changeLogRepository),
      backupRepository: new BackupRepository(db),
      appStateRepository: new AppStateRepository(db),
    };
    
    // Initialize auth service
    services.auth = new AuthService(db, services.repositories);
    
    // Initialize network service
    services.network = new NetworkService(services);
    
    // Initialize PDF service
    services.pdf = new PDFService(appDataPath);
    
    // Initialize backup service
    services.backup = new BackupService(services, appDataPath);
    
    // Initialize sync service
    services.sync = new SyncService(services);
    
    // Initialize IPC service
    services.ipc = new IPCService(ipcMain, services);
    services.ipc.initialize();
    
    // Initialize scheduler service
    services.scheduler = new SchedulerService(services);
    services.scheduler.start();
    
    // Start admin host server if this machine is admin host
    if (services.repositories.appStateRepository.isAdminHost()) {
      await services.network.startAdminHost(appDataPath);
      console.log('Admin host server started');
    }
    
    console.log('All services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize services:', error);
    throw error;
  }
}

/**
 * Create the main application window
 * @returns {void}
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
  });

  // Load the renderer
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../build/index.html'));
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// App lifecycle events
app.whenReady().then(async () => {
  try {
    await initializeServices();
    createWindow();
  } catch (error) {
    console.error('Failed to start application:', error);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  // Cleanup services
  if (services.network) {
    await services.network.stopAdminHost();
  }
  if (services.scheduler) {
    services.scheduler.stop();
  }
  if (services.database) {
    services.database.close();
  }
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
