/**
 * Configuration Manager
 * @module main/config/ConfigManager
 */

const fs = require('fs').promises;
const path = require('path');
const { app } = require('electron');

/**
 * ConfigManager class
 * Manages application configuration loading and updates
 */
class ConfigManager {
  constructor() {
    this.config = null;
    this.configPath = null;
  }

  /**
   * Load configuration
   * @returns {Promise<void>}
   */
  async load() {
    // Determine config path
    if (app.isPackaged) {
      // Production: use config from resources
      this.configPath = path.join(process.resourcesPath, 'config', 'default.json');
    } else {
      // Development: use config from project root
      this.configPath = path.join(__dirname, '../../../config/default.json');
    }

    console.info(`Loading configuration from: ${this.configPath}`);

    try {
      const configData = await fs.readFile(this.configPath, 'utf-8');
      this.config = JSON.parse(configData);
      console.info('Configuration loaded successfully');
    } catch (error) {
      console.error('Failed to load configuration:', error);
      throw new Error('Configuration file not found or invalid');
    }
  }

  /**
   * Get current configuration
   * @returns {Object}
   */
  getConfig() {
    if (!this.config) {
      throw new Error('Configuration not loaded');
    }
    return { ...this.config };
  }

  /**
   * Update configuration
   * @param {Object} updates - Configuration updates
   * @returns {Promise<void>}
   */
  async update(updates) {
    this.config = {
      ...this.config,
      ...updates,
    };

    // Save to file
    await fs.writeFile(this.configPath, JSON.stringify(this.config, null, 2), 'utf-8');
    console.info('Configuration updated');
  }

  /**
   * Resolve data path (handle %APPDATA% and other variables)
   * @param {string} pathStr - Path string
   * @returns {string} Resolved path
   */
  resolveDataPath(pathStr) {
    if (pathStr.includes('%APPDATA%')) {
      const appData = app.getPath('appData');
      return pathStr.replace('%APPDATA%', appData);
    }
    
    if (pathStr.includes('%USERPROFILE%')) {
      const userProfile = app.getPath('home');
      return pathStr.replace('%USERPROFILE%', userProfile);
    }

    return pathStr;
  }

  /**
   * Get a specific config value by key path
   * @param {string} keyPath - Dot-separated key path (e.g., 'app.dataDirectory')
   * @returns {*}
   */
  get(keyPath) {
    const keys = keyPath.split('.');
    let value = this.config;

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return undefined;
      }
    }

    return value;
  }
}

module.exports = { ConfigManager };

