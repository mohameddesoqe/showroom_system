/**
 * Preload script - Exposes safe IPC methods to renderer process
 * Implements security boundary between main and renderer
 */

const { contextBridge, ipcRenderer } = require('electron');

/**
 * Whitelist of allowed IPC channels
 */
const ALLOWED_CHANNELS = {
  // Auth
  'auth:login': true,
  'auth:logout': true,
  'auth:getCurrentUser': true,
  'auth:activateAdmin': true,
  
  // Users
  'users:list': true,
  'users:create': true,
  'users:update': true,
  'users:delete': true,
  
  // Employees
  'employees:list': true,
  'employees:create': true,
  'employees:update': true,
  'employees:delete': true,
  
  // Cars
  'cars:list': true,
  'cars:get': true,
  'cars:create': true,
  'cars:update': true,
  'cars:delete': true,
  
  // Bills
  'bills:list': true,
  'bills:create': true,
  'bills:print': true,
  
  // Config
  'config:get': true,
  'config:update': true,
  
  // Backup
  'backup:list': true,
  'backup:create': true,
  'backup:restore': true,
  
  // Sync
  'sync:status': true,
  'sync:push': true,
  
  // Network
  'network:getHostStatus': true,
  'network:discoverHost': true,
  'network:connectToHost': true,
  'network:getConnectedClients': true,
};

/**
 * Safe IPC invoke wrapper
 * @param {string} channel - IPC channel name
 * @param {any} data - Data to send
 * @returns {Promise<any>} Response from main process
 */
const safeInvoke = async (channel, data) => {
  if (!ALLOWED_CHANNELS[channel]) {
    throw new Error(`IPC channel '${channel}' is not allowed`);
  }
  return ipcRenderer.invoke(channel, data);
};

/**
 * Safe IPC listener wrapper
 * @param {string} channel - IPC channel name
 * @param {Function} callback - Callback function
 * @returns {Function} Cleanup function
 */
const safeOn = (channel, callback) => {
  if (!ALLOWED_CHANNELS[channel]) {
    throw new Error(`IPC channel '${channel}' is not allowed`);
  }
  
  const listener = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  
  // Return cleanup function
  return () => ipcRenderer.removeListener(channel, listener);
};

// Expose protected methods to renderer
contextBridge.exposeInMainWorld('electron', {
  /**
   * Invoke IPC method
   * @param {string} channel - Channel name
   * @param {any} data - Data to send
   * @returns {Promise<any>}
   */
  invoke: safeInvoke,
  
  /**
   * Listen to IPC events
   * @param {string} channel - Channel name
   * @param {Function} callback - Callback function
   * @returns {Function} Cleanup function
   */
  on: safeOn,
  
  /**
   * Get platform information
   * @returns {string}
   */
  platform: process.platform,
});
