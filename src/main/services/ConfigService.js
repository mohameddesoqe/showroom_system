/**
 * Configuration Service
 * Manages application configuration with runtime updates
 */

const fs = require('fs');
const path = require('path');

/**
 * ConfigService class
 * Provides configuration management with get/set methods
 */
class ConfigService {
  /**
   * Creates a ConfigService instance
   * @param {string} configPath - Path to configuration file
   */
  constructor(configPath) {
    this.configPath = configPath;
    this.config = null;
    this.load();
  }

  /**
   * Load configuration from file
   * @returns {void}
   */
  load() {
    try {
      const configData = fs.readFileSync(this.configPath, 'utf8');
      this.config = JSON.parse(configData);
    } catch (error) {
      console.error('Failed to load configuration:', error);
      throw new Error('Configuration file not found or invalid');
    }
  }

  /**
   * Get configuration value by path (dot notation)
   * @param {string} keyPath - Configuration key path (e.g., 'database.filename')
   * @param {any} defaultValue - Default value if key not found
   * @returns {any} Configuration value
   */
  get(keyPath, defaultValue = null) {
    const keys = keyPath.split('.');
    let value = this.config;

    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return defaultValue;
      }
    }

    return value;
  }

  /**
   * Set configuration value by path
   * @param {string} keyPath - Configuration key path
   * @param {any} value - Value to set
   * @returns {void}
   */
  set(keyPath, value) {
    const keys = keyPath.split('.');
    let target = this.config;

    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (!(key in target) || typeof target[key] !== 'object') {
        target[key] = {};
      }
      target = target[key];
    }

    target[keys[keys.length - 1]] = value;
  }

  /**
   * Save configuration to file
   * @returns {void}
   */
  save() {
    try {
      const configData = JSON.stringify(this.config, null, 2);
      fs.writeFileSync(this.configPath, configData, 'utf8');
    } catch (error) {
      console.error('Failed to save configuration:', error);
      throw new Error('Failed to save configuration');
    }
  }

  /**
   * Get entire configuration object
   * @returns {Object} Configuration object
   */
  getAll() {
    return { ...this.config };
  }
}

module.exports = ConfigService;

