/**
 * Base Repository
 * Provides common CRUD operations for all repositories
 */

const { v4: uuidv4 } = require('uuid');

/**
 * BaseRepository class
 * Abstract base class for all repositories
 */
class BaseRepository {
  /**
   * Creates a BaseRepository instance
   * @param {Object} db - SQLite database instance
   * @param {string} tableName - Name of the database table
   * @param {Object} changeLogRepository - ChangeLogRepository instance
   */
  constructor(db, tableName, changeLogRepository = null) {
    this.db = db;
    this.tableName = tableName;
    this.changeLogRepository = changeLogRepository;
  }

  /**
   * Find all records
   * @returns {Array<Object>} Array of records
   */
  findAll() {
    const stmt = this.db.prepare(`SELECT * FROM ${this.tableName}`);
    return stmt.all();
  }

  /**
   * Find record by ID
   * @param {number} id - Record ID
   * @returns {Object|null} Record or null if not found
   */
  findById(id) {
    const stmt = this.db.prepare(`SELECT * FROM ${this.tableName} WHERE id = ?`);
    return stmt.get(id) || null;
  }

  /**
   * Find one record by conditions
   * @param {Object} conditions - Key-value pairs for WHERE clause
   * @returns {Object|null} Record or null if not found
   */
  findOne(conditions) {
    const keys = Object.keys(conditions);
    const whereClause = keys.map((k) => `${k} = ?`).join(' AND ');
    const values = keys.map((k) => conditions[k]);

    const stmt = this.db.prepare(`SELECT * FROM ${this.tableName} WHERE ${whereClause}`);
    return stmt.get(...values) || null;
  }

  /**
   * Find records by conditions
   * @param {Object} conditions - Key-value pairs for WHERE clause
   * @returns {Array<Object>} Array of records
   */
  findBy(conditions) {
    const keys = Object.keys(conditions);
    const whereClause = keys.map((k) => `${k} = ?`).join(' AND ');
    const values = keys.map((k) => conditions[k]);

    const stmt = this.db.prepare(`SELECT * FROM ${this.tableName} WHERE ${whereClause}`);
    return stmt.all(...values);
  }

  /**
   * Count all records
   * @returns {number} Total count
   */
  count() {
    const stmt = this.db.prepare(`SELECT COUNT(*) as count FROM ${this.tableName}`);
    const result = stmt.get();
    return result.count;
  }

  /**
   * Count records by conditions
   * @param {Object} conditions - Key-value pairs for WHERE clause
   * @returns {number} Count
   */
  countBy(conditions) {
    const keys = Object.keys(conditions);
    const whereClause = keys.map((k) => `${k} = ?`).join(' AND ');
    const values = keys.map((k) => conditions[k]);

    const stmt = this.db.prepare(`SELECT COUNT(*) as count FROM ${this.tableName} WHERE ${whereClause}`);
    const result = stmt.get(...values);
    return result.count;
  }

  /**
   * Create a new record
   * @param {Object} data - Record data
   * @param {boolean} logChange - Whether to log change (default: true)
   * @returns {Object} Created record
   */
  create(data, logChange = true) {
    const keys = Object.keys(data);
    const placeholders = keys.map(() => '?').join(', ');
    const columns = keys.join(', ');
    const values = keys.map((k) => data[k]);

    const stmt = this.db.prepare(`
      INSERT INTO ${this.tableName} (${columns})
      VALUES (${placeholders})
    `);

    const result = stmt.run(...values);
    const created = this.findById(result.lastInsertRowid);

    // Log change
    if (logChange && this.changeLogRepository && created) {
      this.changeLogRepository.logChange(
        this.tableName,
        created.id,
        'create',
        created
      );
    }

    return created;
  }

  /**
   * Update a record by ID
   * @param {number} id - Record ID
   * @param {Object} data - Updated data
   * @param {boolean} logChange - Whether to log change (default: true)
   * @returns {Object|null} Updated record or null if not found
   */
  update(id, data, logChange = true) {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }

    const keys = Object.keys(data);
    const setClause = keys.map((k) => `${k} = ?`).join(', ');
    const values = [...keys.map((k) => data[k]), id];

    const stmt = this.db.prepare(`
      UPDATE ${this.tableName}
      SET ${setClause}, updated_at = datetime('now')
      WHERE id = ?
    `);

    stmt.run(...values);
    const updated = this.findById(id);

    // Log change
    if (logChange && this.changeLogRepository && updated) {
      this.changeLogRepository.logChange(
        this.tableName,
        updated.id,
        'update',
        updated
      );
    }

    return updated;
  }

  /**
   * Delete a record by ID
   * @param {number} id - Record ID
   * @param {boolean} logChange - Whether to log change (default: true)
   * @returns {boolean} True if deleted, false if not found
   */
  delete(id, logChange = true) {
    const existing = this.findById(id);
    if (!existing) {
      return false;
    }

    // Log change before deletion
    if (logChange && this.changeLogRepository) {
      this.changeLogRepository.logChange(
        this.tableName,
        id,
        'delete',
        existing
      );
    }

    const stmt = this.db.prepare(`DELETE FROM ${this.tableName} WHERE id = ?`);
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Execute raw SQL query
   * @param {string} sql - SQL query
   * @param {Array} params - Query parameters
   * @returns {Array<Object>} Query results
   */
  query(sql, params = []) {
    const stmt = this.db.prepare(sql);
    return stmt.all(...params);
  }

  /**
   * Execute raw SQL statement
   * @param {string} sql - SQL statement
   * @param {Array} params - Statement parameters
   * @returns {Object} Run result
   */
  execute(sql, params = []) {
    const stmt = this.db.prepare(sql);
    return stmt.run(...params);
  }
}

module.exports = BaseRepository;
