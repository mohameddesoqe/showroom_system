/**
 * EmployeeRepository Unit Tests
 * Tests max employees limit enforcement and CRUD operations
 */

const Database = require('better-sqlite3');
const EmployeeRepository = require('../EmployeeRepository');
const ChangeLogRepository = require('../ChangeLogRepository');

describe('EmployeeRepository', () => {
  let db;
  let changeLogRepo;
  let employeeRepo;

  beforeEach(() => {
    db = new Database(':memory:');
    
    db.exec(`
      CREATE TABLE employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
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
    employeeRepo = new EmployeeRepository(db, changeLogRepo, 4);
  });

  afterEach(() => {
    db.close();
  });

  describe('createEmployee', () => {
    it('should create an employee with valid data', () => {
      const employeeData = {
        name: 'John Doe',
        username: 'johndoe',
        password: 'password123',
      };

      const employee = employeeRepo.createEmployee(employeeData);

      expect(employee).toBeDefined();
      expect(employee.name).toBe('John Doe');
      expect(employee.username).toBe('johndoe');
      expect(employee.password_hash).toBeUndefined();
    });

    it('should enforce max employees limit of 4', () => {
      // Create 4 employees (max limit)
      for (let i = 1; i <= 4; i++) {
        employeeRepo.createEmployee({
          name: `Employee ${i}`,
          username: `emp${i}`,
          password: 'password123',
        });
      }

      // Attempt to create 5th employee should fail
      expect(() => {
        employeeRepo.createEmployee({
          name: 'Employee 5',
          username: 'emp5',
          password: 'password123',
        });
      }).toThrow('Cannot create employee: maximum 4 employees reached');
    });

    it('should create change log entry on employee creation', () => {
      const employee = employeeRepo.createEmployee({
        name: 'John Doe',
        username: 'johndoe',
        password: 'password123',
      });

      const changes = changeLogRepo.getChangesByEntity('employees', employee.id);
      expect(changes.length).toBe(1);
      expect(changes[0].operation).toBe('create');
    });
  });

  describe('getRemainingSlots', () => {
    it('should return correct remaining employee slots', () => {
      expect(employeeRepo.getRemainingSlots()).toBe(4);

      employeeRepo.createEmployee({
        name: 'Employee 1',
        username: 'emp1',
        password: 'password123',
      });

      expect(employeeRepo.getRemainingSlots()).toBe(3);

      employeeRepo.createEmployee({
        name: 'Employee 2',
        username: 'emp2',
        password: 'password123',
      });

      expect(employeeRepo.getRemainingSlots()).toBe(2);
    });
  });
});

