/**
 * Employee Repository
 * Manages employee CRUD operations with business rules
 */

const BaseRepository = require('./BaseRepository');
const bcrypt = require('bcrypt');

const MAX_EMPLOYEES = 4;
const SALT_ROUNDS = 10;

/**
 * EmployeeRepository class
 * Handles employee management with max employees constraint
 */
class EmployeeRepository extends BaseRepository {
  /**
   * Creates an EmployeeRepository instance
   * @param {Object} db - SQLite database instance
   * @param {Object} changeLogRepository - ChangeLogRepository instance
   * @param {number} maxEmployees - Maximum number of employees allowed
   */
  constructor(db, changeLogRepository, maxEmployees = MAX_EMPLOYEES) {
    super(db, 'employees', changeLogRepository);
    this.maxEmployees = maxEmployees;
  }

  /**
   * Create a new employee with password hashing
   * @param {Object} employeeData - Employee data (name, username, password)
   * @returns {Object} Created employee (without password_hash)
   * @throws {Error} If max employees limit reached or validation fails
   */
  createEmployee(employeeData) {
    // Validate max employees limit
    const currentCount = this.count();
    if (currentCount >= this.maxEmployees) {
      throw new Error(`Cannot create employee: maximum ${this.maxEmployees} employees reached`);
    }

    // Validate required fields
    if (!employeeData.name || !employeeData.username || !employeeData.password) {
      throw new Error('Name, username, and password are required');
    }

    // Check for duplicate username
    const existing = this.findOne({ username: employeeData.username });
    if (existing) {
      throw new Error('Username already exists');
    }

    // Hash password
    const passwordHash = bcrypt.hashSync(employeeData.password, SALT_ROUNDS);

    // Create employee
    const employee = this.create(
      {
        name: employeeData.name,
        username: employeeData.username,
        password_hash: passwordHash,
      },
      true
    );

    // Return employee without password_hash
    return this.sanitizeEmployee(employee);
  }

  /**
   * Update employee
   * @param {number} id - Employee ID
   * @param {Object} employeeData - Updated employee data
   * @returns {Object|null} Updated employee or null if not found
   */
  updateEmployee(id, employeeData) {
    const updateData = {};

    if (employeeData.name) {
      updateData.name = employeeData.name;
    }

    if (employeeData.username) {
      // Check for duplicate username
      const existing = this.findOne({ username: employeeData.username });
      if (existing && existing.id !== id) {
        throw new Error('Username already exists');
      }
      updateData.username = employeeData.username;
    }

    if (employeeData.password) {
      updateData.password_hash = bcrypt.hashSync(employeeData.password, SALT_ROUNDS);
    }

    if (Object.keys(updateData).length === 0) {
      return this.sanitizeEmployee(this.findById(id));
    }

    const updated = this.update(id, updateData, true);
    return updated ? this.sanitizeEmployee(updated) : null;
  }

  /**
   * Delete employee
   * @param {number} id - Employee ID
   * @returns {boolean} True if deleted, false if not found
   */
  deleteEmployee(id) {
    return this.delete(id, true);
  }

  /**
   * Verify employee credentials
   * @param {string} username - Username
   * @param {string} password - Plain text password
   * @returns {Object|null} Employee object if credentials valid, null otherwise
   */
  verifyCredentials(username, password) {
    const employee = this.findOne({ username });
    if (!employee) {
      return null;
    }

    const isValid = bcrypt.compareSync(password, employee.password_hash);
    return isValid ? this.sanitizeEmployee(employee) : null;
  }

  /**
   * Find employee by username
   * @param {string} username - Username
   * @returns {Object|null} Employee object or null
   */
  findByUsername(username) {
    const employee = this.findOne({ username });
    return employee ? this.sanitizeEmployee(employee) : null;
  }

  /**
   * Get all employees (sanitized)
   * @returns {Array<Object>} Array of employees without password_hash
   */
  getAllEmployees() {
    const employees = this.findAll();
    return employees.map((e) => this.sanitizeEmployee(e));
  }

  /**
   * Remove password_hash from employee object
   * @param {Object} employee - Employee object
   * @returns {Object} Sanitized employee object
   */
  sanitizeEmployee(employee) {
    if (!employee) return null;
    const { password_hash, ...sanitized } = employee;
    return sanitized;
  }

  /**
   * Get remaining employee slots
   * @returns {number} Number of employees that can still be created
   */
  getRemainingSlots() {
    return this.maxEmployees - this.count();
  }
}

module.exports = EmployeeRepository;
