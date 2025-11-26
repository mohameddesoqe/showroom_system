/**
 * Backup Repository
 * Manages backup records
 */

const BaseRepository = require('./BaseRepository');

/**
 * BackupRepository class
 * Handles backup record management
 */
class BackupRepository extends BaseRepository {
  /**
   * Creates a BackupRepository instance
   * @param {Object} db - SQLite database instance
   */
  constructor(db) {
    // Backups don't need change log (local only)
    super(db, 'backups', null);
  }

  /**
   * Create a backup record
   * @param {Object} backupData - Backup data
   * @returns {Object} Created backup record
   */
  createBackup(backupData) {
    if (!backupData.filepath || !backupData.size || !backupData.machine_id) {
      throw new Error('Filepath, size, and machine_id are required');
    }

    return this.create(
      {
        filepath: backupData.filepath,
        size: backupData.size,
        status: backupData.status || 'success',
        machine_id: backupData.machine_id,
      },
      false // Don't log backup records to change_log
    );
  }

  /**
   * Get all backups ordered by timestamp descending
   * @returns {Array<Object>} Array of backup records
   */
  getAllBackups() {
    const stmt = this.db.prepare(`
      SELECT * FROM backups
      ORDER BY timestamp DESC
    `);
    return stmt.all();
  }

  /**
   * Get backups by machine ID
   * @param {string} machineId - Machine ID
   * @returns {Array<Object>} Array of backup records
   */
  getBackupsByMachine(machineId) {
    const stmt = this.db.prepare(`
      SELECT * FROM backups
      WHERE machine_id = ?
      ORDER BY timestamp DESC
    `);
    return stmt.all(machineId);
  }

  /**
   * Get backups by status
   * @param {string} status - Backup status (success, failed)
   * @returns {Array<Object>} Array of backup records
   */
  getBackupsByStatus(status) {
    return this.findBy({ status });
  }

  /**
   * Get latest backup
   * @returns {Object|null} Latest backup record or null
   */
  getLatestBackup() {
    const stmt = this.db.prepare(`
      SELECT * FROM backups
      WHERE status = 'success'
      ORDER BY timestamp DESC
      LIMIT 1
    `);
    return stmt.get() || null;
  }

  /**
   * Clean up old backup records (keeps last N records)
   * @param {number} keepCount - Number of recent backups to keep
   * @returns {number} Number of records deleted
   */
  cleanup(keepCount = 30) {
    const stmt = this.db.prepare(`
      DELETE FROM backups
      WHERE id NOT IN (
        SELECT id FROM backups
        ORDER BY timestamp DESC
        LIMIT ?
      )
    `);

    const result = stmt.run(keepCount);
    return result.changes;
  }

  /**
   * Get backup statistics
   * @returns {Object} Backup statistics
   */
  getStatistics() {
    const stmt = this.db.prepare(`
      SELECT
        COUNT(*) as total_backups,
        SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) as successful_backups,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_backups,
        SUM(size) as total_size
      FROM backups
    `);

    const result = stmt.get();
    return {
      totalBackups: result.total_backups || 0,
      successfulBackups: result.successful_backups || 0,
      failedBackups: result.failed_backups || 0,
      totalSize: result.total_size || 0,
    };
  }
}

module.exports = BackupRepository;
