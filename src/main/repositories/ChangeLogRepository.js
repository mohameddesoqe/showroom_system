/**
 * ChangeLog Repository
 * Manages change log entries for synchronization
 */

const BaseRepository = require('./BaseRepository');
const { v4: uuidv4 } = require('uuid');

/**
 * ChangeLogRepository class
 * Handles change log CRUD operations
 */
class ChangeLogRepository extends BaseRepository {
  /**
   * Creates a ChangeLogRepository instance
   * @param {Object} db - SQLite database instance
   */
  constructor(db) {
    // Don't pass changeLogRepository to avoid circular dependency
    super(db, 'change_log', null);
  }

  /**
   * Log a change
   * @param {string} entity - Entity name (table name)
   * @param {number} entityId - Entity ID
   * @param {string} operation - Operation type (create, update, delete)
   * @param {Object} payload - Change payload
   * @returns {Object} Created change log entry
   */
  logChange(entity, entityId, operation, payload) {
    const idempotencyKey = uuidv4();

    const stmt = this.db.prepare(`
      INSERT INTO change_log (entity, entity_id, operation, payload, idempotency_key, synced)
      VALUES (?, ?, ?, ?, ?, 0)
    `);

    const result = stmt.run(
      entity,
      entityId,
      operation,
      JSON.stringify(payload),
      idempotencyKey
    );

    return this.findById(result.lastInsertRowid);
  }

  /**
   * Get unsynced changes
   * @param {number} limit - Maximum number of records to return
   * @returns {Array<Object>} Array of unsynced change log entries
   */
  getUnsyncedChanges(limit = 100) {
    const stmt = this.db.prepare(`
      SELECT * FROM change_log
      WHERE synced = 0
      ORDER BY timestamp ASC
      LIMIT ?
    `);

    return stmt.all(limit);
  }

  /**
   * Mark changes as synced
   * @param {Array<number>} ids - Array of change log IDs
   * @returns {number} Number of records updated
   */
  markAsSynced(ids) {
    if (ids.length === 0) {
      return 0;
    }

    const placeholders = ids.map(() => '?').join(', ');
    const stmt = this.db.prepare(`
      UPDATE change_log
      SET synced = 1
      WHERE id IN (${placeholders})
    `);

    const result = stmt.run(...ids);
    return result.changes;
  }

  /**
   * Get changes by entity
   * @param {string} entity - Entity name
   * @param {number} entityId - Entity ID
   * @returns {Array<Object>} Array of change log entries
   */
  getChangesByEntity(entity, entityId) {
    const stmt = this.db.prepare(`
      SELECT * FROM change_log
      WHERE entity = ? AND entity_id = ?
      ORDER BY timestamp DESC
    `);

    return stmt.all(entity, entityId);
  }

  /**
   * Clean up old synced changes (older than N days)
   * @param {number} daysToKeep - Number of days to keep synced changes
   * @returns {number} Number of records deleted
   */
  cleanup(daysToKeep = 30) {
    const stmt = this.db.prepare(`
      DELETE FROM change_log
      WHERE synced = 1
      AND datetime(timestamp) < datetime('now', '-' || ? || ' days')
    `);

    const result = stmt.run(daysToKeep);
    return result.changes;
  }
}

module.exports = ChangeLogRepository;
