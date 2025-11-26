/**
 * User Repository
 * Manages user CRUD operations with business rules
 */

const BaseRepository = require('./BaseRepository');
const bcrypt = require('bcrypt');

const MAX_USERS = 5;
const SALT_ROUNDS = 10;

/**
 * UserRepository class
 * Handles user management with max users constraint
 */
class UserRepository extends BaseRepository {
  /**
   * Creates a UserRepository instance
   * @param {Object} db - SQLite database instance
   * @param {Object} changeLogRepository - ChangeLogRepository instance
   * @param {number} maxUsers - Maximum number of users allowed
   */
  constructor(db, changeLogRepository, maxUsers = MAX_USERS) {
    super(db, 'users', changeLogRepository);
    this.maxUsers = maxUsers;
  }

  /**
   * Create a new user with password hashing
   * @param {Object} userData - User data (username, password, role)
   * @returns {Object} Created user (without password_hash)
   * @throws {Error} If max users limit reached or validation fails
   */
  createUser(userData) {
    // Validate max users limit
    const currentCount = this.count();
    if (currentCount >= this.maxUsers) {
      throw new Error(`Cannot create user: maximum ${this.maxUsers} users reached`);
    }

    // Validate required fields
    if (!userData.username || !userData.password || !userData.role) {
      throw new Error('Username, password, and role are required');
    }

    // Validate role
    const validRoles = ['admin', 'employee', 'user'];
    if (!validRoles.includes(userData.role)) {
      throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
    }

    // Check for duplicate username
    const existing = this.findOne({ username: userData.username });
    if (existing) {
      throw new Error('Username already exists');
    }

    // Hash password
    const passwordHash = bcrypt.hashSync(userData.password, SALT_ROUNDS);

    // Create user
    const user = this.create(
      {
        username: userData.username,
        password_hash: passwordHash,
        role: userData.role,
      },
      true
    );

    // Return user without password_hash
    return this.sanitizeUser(user);
  }

  /**
   * Update user
   * @param {number} id - User ID
   * @param {Object} userData - Updated user data
   * @returns {Object|null} Updated user or null if not found
   */
  updateUser(id, userData) {
    const updateData = {};

    if (userData.username) {
      // Check for duplicate username
      const existing = this.findOne({ username: userData.username });
      if (existing && existing.id !== id) {
        throw new Error('Username already exists');
      }
      updateData.username = userData.username;
    }

    if (userData.password) {
      updateData.password_hash = bcrypt.hashSync(userData.password, SALT_ROUNDS);
    }

    if (userData.role) {
      const validRoles = ['admin', 'employee', 'user'];
      if (!validRoles.includes(userData.role)) {
        throw new Error(`Invalid role. Must be one of: ${validRoles.join(', ')}`);
      }
      updateData.role = userData.role;
    }

    if (Object.keys(updateData).length === 0) {
      return this.sanitizeUser(this.findById(id));
    }

    const updated = this.update(id, updateData, true);
    return updated ? this.sanitizeUser(updated) : null;
  }

  /**
   * Delete user
   * @param {number} id - User ID
   * @returns {boolean} True if deleted, false if not found
   * @throws {Error} If trying to delete the last admin
   */
  deleteUser(id) {
    const user = this.findById(id);
    if (!user) {
      return false;
    }

    // Prevent deletion of last admin
    if (user.role === 'admin') {
      const adminCount = this.countBy({ role: 'admin' });
      if (adminCount <= 1) {
        throw new Error('Cannot delete the last admin user');
      }
    }

    return this.delete(id, true);
  }

  /**
   * Verify user credentials
   * @param {string} username - Username
   * @param {string} password - Plain text password
   * @returns {Object|null} User object if credentials valid, null otherwise
   */
  verifyCredentials(username, password) {
    const user = this.findOne({ username });
    if (!user) {
      return null;
    }

    const isValid = bcrypt.compareSync(password, user.password_hash);
    return isValid ? this.sanitizeUser(user) : null;
  }

  /**
   * Find user by username
   * @param {string} username - Username
   * @returns {Object|null} User object or null
   */
  findByUsername(username) {
    const user = this.findOne({ username });
    return user ? this.sanitizeUser(user) : null;
  }

  /**
   * Get all users (sanitized)
   * @returns {Array<Object>} Array of users without password_hash
   */
  getAllUsers() {
    const users = this.findAll();
    return users.map((u) => this.sanitizeUser(u));
  }

  /**
   * Remove password_hash from user object
   * @param {Object} user - User object
   * @returns {Object} Sanitized user object
   */
  sanitizeUser(user) {
    if (!user) return null;
    const { password_hash, ...sanitized } = user;
    return sanitized;
  }

  /**
   * Get remaining user slots
   * @returns {number} Number of users that can still be created
   */
  getRemainingSlots() {
    return this.maxUsers - this.count();
  }
}

module.exports = UserRepository;
