/**
 * UserRepository Unit Tests
 * Tests max users limit enforcement and CRUD operations
 */

const Database = require('better-sqlite3');
const UserRepository = require('../UserRepository');
const ChangeLogRepository = require('../ChangeLogRepository');

describe('UserRepository', () => {
  let db;
  let changeLogRepo;
  let userRepo;

  beforeEach(() => {
    // Create in-memory database
    db = new Database(':memory:');
    
    // Create tables
    db.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin', 'employee', 'user')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE change_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity TEXT NOT NULL,
        entity_id INTEGER NOT NULL,
        operation TEXT NOT NULL CHECK(operation IN ('create', 'update', 'delete')),
        payload TEXT NOT NULL,
        timestamp TEXT NOT NULL DEFAULT (datetime('now')),
        synced INTEGER NOT NULL DEFAULT 0,
        idempotency_key TEXT NOT NULL UNIQUE
      );
    `);

    changeLogRepo = new ChangeLogRepository(db);
    userRepo = new UserRepository(db, changeLogRepo, 5);
  });

  afterEach(() => {
    db.close();
  });

  describe('createUser', () => {
    it('should create a user with valid data', () => {
      const userData = {
        username: 'testuser',
        password: 'password123',
        role: 'user',
      };

      const user = userRepo.createUser(userData);

      expect(user).toBeDefined();
      expect(user.username).toBe('testuser');
      expect(user.role).toBe('user');
      expect(user.password_hash).toBeUndefined(); // Should be sanitized
    });

    it('should enforce max users limit', () => {
      // Create 5 users (max limit)
      for (let i = 1; i <= 5; i++) {
        userRepo.createUser({
          username: `user${i}`,
          password: 'password123',
          role: 'user',
        });
      }

      // Attempt to create 6th user should fail
      expect(() => {
        userRepo.createUser({
          username: 'user6',
          password: 'password123',
          role: 'user',
        });
      }).toThrow('Cannot create user: maximum 5 users reached');
    });

    it('should create change log entry on user creation', () => {
      const userData = {
        username: 'testuser',
        password: 'password123',
        role: 'user',
      };

      const user = userRepo.createUser(userData);

      // Check change log
      const changes = changeLogRepo.getChangesByEntity('users', user.id);
      expect(changes.length).toBe(1);
      expect(changes[0].operation).toBe('create');
    });

    it('should reject duplicate username', () => {
      userRepo.createUser({
        username: 'duplicate',
        password: 'password123',
        role: 'user',
      });

      expect(() => {
        userRepo.createUser({
          username: 'duplicate',
          password: 'password456',
          role: 'user',
        });
      }).toThrow('Username already exists');
    });

    it('should reject invalid role', () => {
      expect(() => {
        userRepo.createUser({
          username: 'testuser',
          password: 'password123',
          role: 'invalid',
        });
      }).toThrow('Invalid role');
    });
  });

  describe('verifyCredentials', () => {
    it('should verify valid credentials', () => {
      userRepo.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'user',
      });

      const user = userRepo.verifyCredentials('testuser', 'password123');
      expect(user).toBeDefined();
      expect(user.username).toBe('testuser');
    });

    it('should reject invalid password', () => {
      userRepo.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'user',
      });

      const user = userRepo.verifyCredentials('testuser', 'wrongpassword');
      expect(user).toBeNull();
    });

    it('should reject non-existent username', () => {
      const user = userRepo.verifyCredentials('nonexistent', 'password123');
      expect(user).toBeNull();
    });
  });

  describe('deleteUser', () => {
    it('should delete a user', () => {
      const user = userRepo.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'user',
      });

      const result = userRepo.deleteUser(user.id);
      expect(result).toBe(true);

      const deleted = userRepo.findById(user.id);
      expect(deleted).toBeNull();
    });

    it('should prevent deletion of last admin', () => {
      const admin = userRepo.createUser({
        username: 'admin',
        password: 'admin123',
        role: 'admin',
      });

      expect(() => {
        userRepo.deleteUser(admin.id);
      }).toThrow('Cannot delete the last admin user');
    });

    it('should create change log entry on deletion', () => {
      const user = userRepo.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'user',
      });

      userRepo.deleteUser(user.id);

      const changes = changeLogRepo.getChangesByEntity('users', user.id);
      const deleteChange = changes.find((c) => c.operation === 'delete');
      expect(deleteChange).toBeDefined();
    });
  });

  describe('getRemainingSlots', () => {
    it('should return correct remaining slots', () => {
      expect(userRepo.getRemainingSlots()).toBe(5);

      userRepo.createUser({
        username: 'user1',
        password: 'password123',
        role: 'user',
      });

      expect(userRepo.getRemainingSlots()).toBe(4);
    });
  });
});

