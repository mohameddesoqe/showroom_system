/**
 * Database Manager - Handles SQLite database initialization and migrations
 * @module main/database/DatabaseManager
 */

const Database = require('better-sqlite3');
const { runMigrations } = require('./migrations');

/**
 * DatabaseManager class
 * Manages database connection, initialization, and migrations
 */
class DatabaseManager {
  /**
   * @param {string} dbPath - Path to SQLite database file
   */
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  /**
   * Initialize database and run migrations
   * @returns {Promise<void>}
   */
  async initialize() {
    console.info(`Initializing database at: ${this.dbPath}`);
    
    this.db = new Database(this.dbPath);
    
    // Enable foreign keys
    this.db.pragma('foreign_keys = ON');
    
    // Enable WAL mode for better concurrency
    this.db.pragma('journal_mode = WAL');
    
    // Run migrations
    await runMigrations(this.db);
    
    console.info('Database initialized successfully');
  }

  /**
   * Get database instance
   * @returns {Database}
   */
  getDatabase() {
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    return this.db;
  }

  /**
   * Close database connection
   * @returns {Promise<void>}
   */
  async close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      console.info('Database connection closed');
    }
  }

  /**
   * Execute multiple statements in a transaction
   * @param {Function} callback - Function to execute in transaction
   * @returns {*} Result of callback
   */
  transaction(callback) {
    return this.db.transaction(callback)();
  }
}

module.exports = { DatabaseManager };

