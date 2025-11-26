/**
 * UserRepository Unit Tests
 */

const Database = require('better-sqlite3');
const { UserRepository } = require('../../src/main/repositories/UserRepository');
const { runMigrations } = require('../../src/main/database/migrations');

describe('UserRepository', () => {
  let db;
  let userRepository;
  const config = {
    limits: { maxUsers: 5 },
    security: { bcryptRounds: 10 },
  };

  beforeEach(async () => {
    // Create in-memory database for testing
    db = new Database(':memory:');
    await runMigrations(db);
    userRepository = new UserRepository(db, config);
  });

  afterEach(() => {
    db.close();
  });

  describe('User Limits Enforcement', () => {
    test('should enforce maximum users limit', async () => {
      // Create 5 users (including the default admin that's seeded)
      // First delete the default admin to test from zero
      const defaultAdmin = userRepository.findByUsername('admin');
      if (defaultAdmin) {
        userRepository.delete(defaultAdmin.id, false);
      }

      // Create 5 users
      for (let i = 0; i < 5; i++) {
        await userRepository.createUser({
          username: `user${i}`,
          password: 'password123',
          role: 'user',
        });
      }

      // Attempting to create 6th user should fail
      await expect(
        userRepository.createUser({
          username: 'user6',
          password: 'password123',
          role: 'user',
        })
      ).rejects.toThrow('maximum limit of 5 users reached');
    });

    test('should allow creating user when under limit', async () => {
      const userId = await userRepository.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'user',
      });

      expect(userId).toBeDefined();
      const user = userRepository.getUserById(userId);
      expect(user.username).toBe('testuser');
    });
  });

  describe('Password Handling', () => {
    test('should hash passwords when creating user', async () => {
      const userId = await userRepository.createUser({
        username: 'testuser',
        password: 'plaintext',
        role: 'user',
      });

      const user = userRepository.findById(userId);
      expect(user.password_hash).toBeDefined();
      expect(user.password_hash).not.toBe('plaintext');
    });

    test('should verify correct password', async () => {
      await userRepository.createUser({
        username: 'testuser',
        password: 'correctpassword',
        role: 'user',
      });

      const user = await userRepository.verifyPassword('testuser', 'correctpassword');
      expect(user).toBeDefined();
      expect(user.username).toBe('testuser');
    });

    test('should reject incorrect password', async () => {
      await userRepository.createUser({
        username: 'testuser',
        password: 'correctpassword',
        role: 'user',
      });

      const user = await userRepository.verifyPassword('testuser', 'wrongpassword');
      expect(user).toBeNull();
    });

    test('should not return password hash in getUserById', async () => {
      const userId = await userRepository.createUser({
        username: 'testuser',
        password: 'password123',
        role: 'user',
      });

      const user = userRepository.getUserById(userId);
      expect(user.password_hash).toBeUndefined();
      expect(user.username).toBe('testuser');
    });
  });

  describe('User CRUD Operations', () => {
    test('should create and find user by username', async () => {
      await userRepository.createUser({
        username: 'findme',
        password: 'password123',
        role: 'user',
      });

      const user = userRepository.findByUsername('findme');
      expect(user).toBeDefined();
      expect(user.username).toBe('findme');
    });

    test('should get all users without password hashes', async () => {
      await userRepository.createUser({
        username: 'user1',
        password: 'password123',
        role: 'user',
      });

      const users = userRepository.getAllUsers();
      expect(users.length).toBeGreaterThan(0);
      users.forEach((user) => {
        expect(user.password_hash).toBeUndefined();
      });
    });

    test('should delete user', async () => {
      const userId = await userRepository.createUser({
        username: 'deleteme',
        password: 'password123',
        role: 'user',
      });

      userRepository.delete(userId);
      const user = userRepository.getUserById(userId);
      expect(user).toBeNull();
    });
  });
});

