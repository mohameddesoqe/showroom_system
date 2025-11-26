/**
 * EmployeeRepository Unit Tests
 */

const Database = require('better-sqlite3');
const { EmployeeRepository } = require('../../src/main/repositories/EmployeeRepository');
const { runMigrations } = require('../../src/main/database/migrations');

describe('EmployeeRepository', () => {
  let db;
  let employeeRepository;
  const config = {
    limits: { maxEmployees: 4 },
    security: { bcryptRounds: 10 },
  };

  beforeEach(async () => {
    db = new Database(':memory:');
    await runMigrations(db);
    employeeRepository = new EmployeeRepository(db, config);
  });

  afterEach(() => {
    db.close();
  });

  describe('Employee Limits Enforcement', () => {
    test('should enforce maximum employees limit', async () => {
      // Create 4 employees
      for (let i = 0; i < 4; i++) {
        await employeeRepository.createEmployee({
          name: `Employee ${i}`,
          username: `emp${i}`,
          password: 'password123',
        });
      }

      // Attempting to create 5th employee should fail
      await expect(
        employeeRepository.createEmployee({
          name: 'Employee 5',
          username: 'emp5',
          password: 'password123',
        })
      ).rejects.toThrow('maximum limit of 4 employees reached');
    });

    test('should allow creating employee when under limit', async () => {
      const empId = await employeeRepository.createEmployee({
        name: 'Test Employee',
        username: 'testemp',
        password: 'password123',
      });

      expect(empId).toBeDefined();
      const employee = employeeRepository.getEmployeeById(empId);
      expect(employee.name).toBe('Test Employee');
    });
  });

  describe('Employee CRUD Operations', () => {
    test('should create and find employee by username', async () => {
      await employeeRepository.createEmployee({
        name: 'John Doe',
        username: 'johndoe',
        password: 'password123',
      });

      const employee = employeeRepository.findByUsername('johndoe');
      expect(employee).toBeDefined();
      expect(employee.name).toBe('John Doe');
    });

    test('should verify employee password and return role', async () => {
      await employeeRepository.createEmployee({
        name: 'Jane Doe',
        username: 'janedoe',
        password: 'correctpassword',
      });

      const employee = await employeeRepository.verifyPassword('janedoe', 'correctpassword');
      expect(employee).toBeDefined();
      expect(employee.role).toBe('employee');
    });

    test('should get all employees without password hashes', async () => {
      await employeeRepository.createEmployee({
        name: 'Employee 1',
        username: 'emp1',
        password: 'password123',
      });

      const employees = employeeRepository.getAllEmployees();
      expect(employees.length).toBeGreaterThan(0);
      employees.forEach((emp) => {
        expect(emp.password_hash).toBeUndefined();
      });
    });
  });
});

