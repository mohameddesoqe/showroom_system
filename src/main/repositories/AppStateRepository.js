/**
 * AppState Repository
 * Manages application state (machine_id, host status, etc.)
 */

/**
 * AppStateRepository class
 * Handles key-value state storage
 */
class AppStateRepository {
  /**
   * Creates an AppStateRepository instance
   * @param {Object} db - SQLite database instance
   */
  constructor(db) {
    this.db = db;
  }

  /**
   * Get a state value
   * @param {string} key - State key
   * @returns {string|null} State value or null
   */
  get(key) {
    const stmt = this.db.prepare('SELECT value FROM app_state WHERE key = ?');
    const result = stmt.get(key);
    return result ? result.value : null;
  }

  /**
   * Set a state value
   * @param {string} key - State key
   * @param {string} value - State value
   * @returns {void}
   */
  set(key, value) {
    const stmt = this.db.prepare(`
      INSERT INTO app_state (key, value)
      VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = datetime('now')
    `);
    stmt.run(key, value);
  }

  /**
   * Delete a state value
   * @param {string} key - State key
   * @returns {boolean} True if deleted, false if not found
   */
  delete(key) {
    const stmt = this.db.prepare('DELETE FROM app_state WHERE key = ?');
    const result = stmt.run(key);
    return result.changes > 0;
  }

  /**
   * Get all state values
   * @returns {Object} Object with key-value pairs
   */
  getAll() {
    const stmt = this.db.prepare('SELECT key, value FROM app_state');
    const rows = stmt.all();

    const state = {};
    rows.forEach((row) => {
      state[row.key] = row.value;
    });

    return state;
  }

  /**
   * Check if machine is configured as admin host
   * @returns {boolean}
   */
  isAdminHost() {
    const value = this.get('is_admin_host');
    return value === 'true';
  }

  /**
   * Set machine as admin host
   * @param {boolean} isHost
   * @returns {void}
   */
  setAdminHost(isHost) {
    this.set('is_admin_host', isHost ? 'true' : 'false');
  }

  /**
   * Get machine ID
   * @returns {string|null}
   */
  getMachineId() {
    return this.get('machine_id');
  }

  /**
   * Set machine ID
   * @param {string} machineId
   * @returns {void}
   */
  setMachineId(machineId) {
    this.set('machine_id', machineId);
  }

  /**
   * Get remote host address (for employee clients)
   * @returns {string|null}
   */
  getRemoteHost() {
    return this.get('remote_host');
  }

  /**
   * Set remote host address
   * @param {string} host
   * @returns {void}
   */
  setRemoteHost(host) {
    this.set('remote_host', host);
  }
}

module.exports = AppStateRepository;

