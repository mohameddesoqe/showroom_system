/**
 * Database migrations
 * @module main/database/migrations
 */

const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcrypt');

/**
 * Migration version tracking table
 */
const createMigrationsTable = `
  CREATE TABLE IF NOT EXISTS migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    version INTEGER NOT NULL UNIQUE,
    name TEXT NOT NULL,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`;

/**
 * Migration 001: Create users table
 */
const migration001 = {
  version: 1,
  name: 'create_users_table',
  up: `
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE INDEX idx_users_username ON users(username);
    CREATE INDEX idx_users_role ON users(role);
  `,
};

/**
 * Migration 002: Create employees table
 */
const migration002 = {
  version: 2,
  name: 'create_employees_table',
  up: `
    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE INDEX idx_employees_username ON employees(username);
  `,
};

/**
 * Migration 003: Create cars table
 */
const migration003 = {
  version: 3,
  name: 'create_cars_table',
  up: `
    CREATE TABLE IF NOT EXISTS cars (
      id TEXT PRIMARY KEY,
      vin TEXT NOT NULL UNIQUE,
      make TEXT NOT NULL,
      model TEXT NOT NULL,
      year INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('available', 'reserved', 'sold')) DEFAULT 'available',
      attributes TEXT DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE INDEX idx_cars_vin ON cars(vin);
    CREATE INDEX idx_cars_status ON cars(status);
    CREATE INDEX idx_cars_make_model ON cars(make, model);
  `,
};

/**
 * Migration 004: Create bills table
 */
const migration004 = {
  version: 4,
  name: 'create_bills_table',
  up: `
    CREATE TABLE IF NOT EXISTS bills (
      id TEXT PRIMARY KEY,
      bill_no TEXT NOT NULL UNIQUE,
      car_id TEXT NOT NULL,
      buyer_id TEXT,
      employee_id TEXT,
      amount REAL NOT NULL,
      items TEXT DEFAULT '[]',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (car_id) REFERENCES cars(id) ON DELETE RESTRICT,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE SET NULL
    );
    
    CREATE INDEX idx_bills_bill_no ON bills(bill_no);
    CREATE INDEX idx_bills_car_id ON bills(car_id);
    CREATE INDEX idx_bills_created_at ON bills(created_at);
  `,
};

/**
 * Migration 005: Create change_log table
 */
const migration005 = {
  version: 5,
  name: 'create_change_log_table',
  up: `
    CREATE TABLE IF NOT EXISTS change_log (
      id TEXT PRIMARY KEY,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation TEXT NOT NULL CHECK(operation IN ('INSERT', 'UPDATE', 'DELETE')),
      payload TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      synced INTEGER DEFAULT 0,
      idempotency_key TEXT NOT NULL UNIQUE
    );
    
    CREATE INDEX idx_change_log_entity ON change_log(entity);
    CREATE INDEX idx_change_log_synced ON change_log(synced);
    CREATE INDEX idx_change_log_timestamp ON change_log(timestamp);
    CREATE INDEX idx_change_log_idempotency ON change_log(idempotency_key);
  `,
};

/**
 * Migration 006: Create backups table
 */
const migration006 = {
  version: 6,
  name: 'create_backups_table',
  up: `
    CREATE TABLE IF NOT EXISTS backups (
      id TEXT PRIMARY KEY,
      filepath TEXT NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      size INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('success', 'failed')) DEFAULT 'success',
      machine_id TEXT NOT NULL
    );
    
    CREATE INDEX idx_backups_timestamp ON backups(timestamp);
    CREATE INDEX idx_backups_machine_id ON backups(machine_id);
  `,
};

/**
 * Migration 007: Create app_settings table
 */
const migration007 = {
  version: 7,
  name: 'create_app_settings_table',
  up: `
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `,
};

/**
 * All migrations in order
 */
const migrations = [
  migration001,
  migration002,
  migration003,
  migration004,
  migration005,
  migration006,
  migration007,
];

/**
 * Check if migration has been applied
 * @param {Database} db - Database instance
 * @param {number} version - Migration version
 * @returns {boolean}
 */
function isMigrationApplied(db, version) {
  const stmt = db.prepare('SELECT COUNT(*) as count FROM migrations WHERE version = ?');
  const result = stmt.get(version);
  return result.count > 0;
}

/**
 * Record migration as applied
 * @param {Database} db - Database instance
 * @param {number} version - Migration version
 * @param {string} name - Migration name
 */
function recordMigration(db, version, name) {
  const stmt = db.prepare('INSERT INTO migrations (version, name) VALUES (?, ?)');
  stmt.run(version, name);
}

/**
 * Run all pending migrations
 * @param {Database} db - Database instance
 * @returns {Promise<void>}
 */
async function runMigrations(db) {
  console.info('Running database migrations...');

  // Create migrations tracking table
  db.exec(createMigrationsTable);

  // Run each migration
  for (const migration of migrations) {
    if (!isMigrationApplied(db, migration.version)) {
      console.info(`Applying migration ${migration.version}: ${migration.name}`);
      
      db.transaction(() => {
        db.exec(migration.up);
        recordMigration(db, migration.version, migration.name);
      })();
      
      console.info(`Migration ${migration.version} applied successfully`);
    }
  }

  // Seed initial data if needed
  await seedInitialData(db);

  console.info('All migrations completed');
}

/**
 * Seed initial data
 * @param {Database} db - Database instance
 */
async function seedInitialData(db) {
  // Check if we need to seed
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  
  if (userCount.count === 0) {
    console.info('Seeding initial data...');
    
    // Create default admin user (password: admin123)
    const adminId = uuidv4();
    const adminPasswordHash = await bcrypt.hash('admin123', 10);
    
    const insertAdmin = db.prepare(`
      INSERT INTO users (id, username, password_hash, role)
      VALUES (?, ?, ?, ?)
    `);
    
    insertAdmin.run(adminId, 'admin', adminPasswordHash, 'admin');
    
    console.info('Initial data seeded successfully');
    console.info('Default admin credentials: username=admin, password=admin123');
  }
}

module.exports = { runMigrations };

