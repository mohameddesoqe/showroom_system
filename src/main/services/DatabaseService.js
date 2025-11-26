/**
 * Database Service
 * Manages SQLite database connection and migrations
 */

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

/**
 * DatabaseService class
 * Handles database initialization, migrations, and transactions
 */
class DatabaseService {
  /**
   * Creates a DatabaseService instance
   * @param {string} dbPath - Path to database file
   * @param {Object} options - Database options
   */
  constructor(dbPath, options = {}) {
    this.dbPath = dbPath;
    this.options = options;
    this.db = null;
  }

  /**
   * Initialize database and run migrations
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      // Ensure database directory exists
      const dbDir = path.dirname(this.dbPath);
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }

      // Open database connection
      this.db = new Database(this.dbPath, {
        verbose: process.env.NODE_ENV === 'development' ? console.log : null,
        ...this.options,
      });

      // Enable foreign keys
      this.db.pragma('foreign_keys = ON');

      // Run migrations
      await this.runMigrations();

      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  /**
   * Run database migrations
   * @returns {Promise<void>}
   */
  async runMigrations() {
    // Create migrations table if not exists
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        executed_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);

    const migrations = this.getMigrations();

    for (const migration of migrations) {
      const exists = this.db
        .prepare('SELECT id FROM migrations WHERE name = ?')
        .get(migration.name);

      if (!exists) {
        console.log(`Running migration: ${migration.name}`);
        this.db.exec(migration.sql);
        this.db.prepare('INSERT INTO migrations (name) VALUES (?)').run(migration.name);
        console.log(`Migration completed: ${migration.name}`);
      }
    }
  }

  /**
   * Get migration definitions
   * @returns {Array<Object>} Array of migration objects
   */
  getMigrations() {
    return [
      {
        name: '001_initial_schema',
        sql: `
          -- Users table
          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('admin', 'employee', 'user')),
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- Employees table
          CREATE TABLE IF NOT EXISTS employees (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- Cars table
          CREATE TABLE IF NOT EXISTS cars (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            vin TEXT NOT NULL UNIQUE,
            make TEXT NOT NULL,
            model TEXT NOT NULL,
            year INTEGER NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('available', 'reserved', 'sold')) DEFAULT 'available',
            attributes TEXT, -- JSON
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- Bills table
          CREATE TABLE IF NOT EXISTS bills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bill_no TEXT NOT NULL UNIQUE,
            car_id INTEGER NOT NULL,
            buyer_name TEXT NOT NULL,
            buyer_contact TEXT,
            employee_id INTEGER,
            amount REAL NOT NULL,
            items TEXT, -- JSON
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (car_id) REFERENCES cars(id),
            FOREIGN KEY (employee_id) REFERENCES employees(id)
          );

          -- Change log table (for sync)
          CREATE TABLE IF NOT EXISTS change_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            entity TEXT NOT NULL,
            entity_id INTEGER NOT NULL,
            operation TEXT NOT NULL CHECK(operation IN ('create', 'update', 'delete')),
            payload TEXT NOT NULL, -- JSON
            timestamp TEXT NOT NULL DEFAULT (datetime('now')),
            synced INTEGER NOT NULL DEFAULT 0,
            idempotency_key TEXT NOT NULL UNIQUE
          );

          -- Backups table
          CREATE TABLE IF NOT EXISTS backups (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filepath TEXT NOT NULL,
            timestamp TEXT NOT NULL DEFAULT (datetime('now')),
            size INTEGER NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('success', 'failed')) DEFAULT 'success',
            machine_id TEXT NOT NULL
          );

          -- App state table (for storing machine_id, host status, etc.)
          CREATE TABLE IF NOT EXISTS app_state (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
          );

          -- Indexes
          CREATE INDEX IF NOT EXISTS idx_cars_status ON cars(status);
          CREATE INDEX IF NOT EXISTS idx_change_log_synced ON change_log(synced);
          CREATE INDEX IF NOT EXISTS idx_change_log_entity ON change_log(entity, entity_id);
        `,
      },
      {
        name: '002_seed_data',
        sql: `
          -- Insert default admin user (password: admin123)
          INSERT OR IGNORE INTO users (id, username, password_hash, role)
          VALUES (1, 'admin', '$2b$10$rY8TqNYYRJXxUvQZqjZYn.vhJ5YJ8MqQjvH4VNBvw7SXvXJ5GJ5hy', 'admin');
        `,
      },
    ];
  }

  /**
   * Execute a function within a transaction
   * @param {Function} fn - Function to execute
   * @returns {any} Result of the function
   */
  transaction(fn) {
    return this.db.transaction(fn)();
  }

  /**
   * Get database instance
   * @returns {Database} SQLite database instance
   */
  getDb() {
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    return this.db;
  }

  /**
   * Close database connection
   * @returns {void}
   */
  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

module.exports = DatabaseService;

