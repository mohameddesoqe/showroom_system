/**
 * Auth Service
 * Manages authentication and authorization
 */

const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');

// Hardcoded admin credential for initial activation
const ADMIN_ACTIVATION_CREDENTIAL = 'CarShowroom@Admin2024!';

/**
 * AuthService class
 * Handles user authentication and session management
 */
class AuthService {
  /**
   * Creates an AuthService instance
   * @param {Object} db - Database instance
   * @param {Object} repositories - Repository instances
   */
  constructor(db, repositories) {
    this.db = db;
    this.userRepository = repositories.userRepository;
    this.employeeRepository = repositories.employeeRepository;
    this.appStateRepository = repositories.appStateRepository;
    this.currentSession = null;
  }

  /**
   * Activate admin host (first-run setup)
   * @param {string} credential - Admin activation credential
   * @returns {Promise<Object>} Activation result with admin user
   * @throws {Error} If credential is invalid or already activated
   */
  async activateAdminHost(credential) {
    // Check if already activated
    if (this.appStateRepository.isAdminHost()) {
      throw new Error('Admin host already activated');
    }

    // Verify credential
    if (credential !== ADMIN_ACTIVATION_CREDENTIAL) {
      throw new Error('Invalid admin credential');
    }

    // Generate machine ID
    const machineId = uuidv4();
    
    // Set admin host status and machine ID
    this.appStateRepository.setAdminHost(true);
    this.appStateRepository.setMachineId(machineId);

    // Get the default admin user (created in seed data)
    const adminUser = this.userRepository.findByUsername('admin');
    
    if (!adminUser) {
      throw new Error('Default admin user not found in database');
    }

    // Create session
    this.currentSession = {
      user: adminUser,
      role: adminUser.role,
      isHost: true,
      machineId,
      loginTime: new Date().toISOString(),
    };

    console.log('Admin host activated successfully');

    return {
      success: true,
      user: adminUser,
      machineId,
      message: 'Admin host activated successfully',
      needsRestart: true, // Network service will start on restart
    };
  }

  /**
   * Login user or employee
   * @param {string} username - Username
   * @param {string} password - Password
   * @returns {Object} Login result with user data
   * @throws {Error} If credentials are invalid
   */
  async login(username, password) {
    if (!username || !password) {
      throw new Error('Username and password are required');
    }

    // Try to authenticate as user first
    let user = this.userRepository.verifyCredentials(username, password);
    let role = 'user';
    let isEmployee = false;

    // If not a user, try employee
    if (!user) {
      user = this.employeeRepository.verifyCredentials(username, password);
      if (user) {
        role = 'employee';
        isEmployee = true;
      }
    } else {
      role = user.role;
    }

    if (!user) {
      throw new Error('Invalid username or password');
    }

    // Check if this machine is an admin host or connected to one
    const isHost = this.appStateRepository.isAdminHost();
    const machineId = this.appStateRepository.getMachineId();

    // Create session
    this.currentSession = {
      user,
      role,
      isEmployee,
      isHost,
      machineId,
      loginTime: new Date().toISOString(),
    };

    console.log(`User ${username} logged in successfully (role: ${role})`);

    return {
      success: true,
      user: {
        ...user,
        role,
      },
    };
  }

  /**
   * Logout current user
   * @returns {Object} Logout result
   */
  async logout() {
    if (this.currentSession) {
      console.log(`User ${this.currentSession.user.username} logged out`);
      this.currentSession = null;
    }

    return {
      success: true,
    };
  }

  /**
   * Get current session
   * @returns {Object|null} Current session or null
   */
  getCurrentSession() {
    return this.currentSession;
  }

  /**
   * Get current user
   * @returns {Object|null} Current user or null
   */
  getCurrentUser() {
    if (!this.currentSession) {
      return null;
    }

    return {
      ...this.currentSession.user,
      role: this.currentSession.role,
    };
  }

  /**
   * Check if current user has permission
   * @param {string} permission - Permission to check (e.g., 'users:create')
   * @returns {boolean} True if user has permission
   */
  hasPermission(permission) {
    if (!this.currentSession) {
      return false;
    }

    const role = this.currentSession.role;
    
    // Define permissions by role
    const permissions = {
      admin: [
        'users:*',
        'employees:*',
        'cars:*',
        'bills:*',
        'config:*',
        'backup:*',
        'sync:*',
      ],
      employee: [
        'cars:read',
        'bills:create',
        'bills:read',
        'bills:print',
      ],
      user: [
        'cars:read',
      ],
    };

    const rolePermissions = permissions[role] || [];

    // Check for exact match or wildcard
    return rolePermissions.some((p) => {
      if (p.endsWith(':*')) {
        const prefix = p.slice(0, -2);
        return permission.startsWith(prefix);
      }
      return p === permission;
    });
  }

  /**
   * Require permission (throws if not authorized)
   * @param {string} permission - Permission to require
   * @throws {Error} If user doesn't have permission
   */
  requirePermission(permission) {
    if (!this.hasPermission(permission)) {
      throw new Error('Unauthorized: insufficient permissions');
    }
  }

  /**
   * Require authentication (throws if not logged in)
   * @throws {Error} If user is not authenticated
   */
  requireAuth() {
    if (!this.currentSession) {
      throw new Error('Unauthorized: not logged in');
    }
  }

  /**
   * Check if system needs first-run setup
   * @returns {boolean} True if first-run setup needed
   */
  needsFirstRun() {
    return !this.appStateRepository.isAdminHost() && !this.appStateRepository.getRemoteHost();
  }

  /**
   * Get machine info
   * @returns {Object} Machine information
   */
  getMachineInfo() {
    return {
      machineId: this.appStateRepository.getMachineId(),
      isAdminHost: this.appStateRepository.isAdminHost(),
      remoteHost: this.appStateRepository.getRemoteHost(),
    };
  }
}

module.exports = AuthService;
