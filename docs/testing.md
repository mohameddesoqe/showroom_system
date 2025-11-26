# Testing Guide

## Testing Strategy

The Car Showroom System uses a multi-layered testing approach:

1. **Unit Tests**: Test individual functions and classes in isolation
2. **Integration Tests**: Test interactions between modules
3. **End-to-End (E2E) Tests**: Test complete user workflows
4. **Manual Tests**: Test scenarios that are difficult to automate

## Running Tests

### All Tests

```bash
npm test
```

### Watch Mode

```bash
npm run test:watch
```

### Coverage Report

```bash
npm test -- --coverage
```

Coverage reports are generated in `coverage/` directory.

### E2E Tests

```bash
npm run test:e2e
```

## Unit Tests

### Test Files Location

Unit tests are co-located with the code they test:

```
src/main/repositories/__tests__/UserRepository.test.js
src/main/repositories/__tests__/EmployeeRepository.test.js
src/main/services/__tests__/SchedulerService.test.js
```

### Writing Unit Tests

#### Repository Tests Example

```javascript
describe('UserRepository', () => {
  let db;
  let userRepo;

  beforeEach(() => {
    // Create in-memory database
    db = new Database(':memory:');
    // Setup tables...
    userRepo = new UserRepository(db, changeLogRepo, 5);
  });

  afterEach(() => {
    db.close();
  });

  it('should enforce max users limit', () => {
    // Create 5 users
    for (let i = 1; i <= 5; i++) {
      userRepo.createUser({
        username: `user${i}`,
        password: 'password123',
        role: 'user',
      });
    }

    // 6th user should fail
    expect(() => {
      userRepo.createUser({
        username: 'user6',
        password: 'password123',
        role: 'user',
      });
    }).toThrow('Cannot create user: maximum 5 users reached');
  });
});
```

#### Service Tests Example

```javascript
describe('SchedulerService', () => {
  let mockServices;
  let scheduler;

  beforeEach(() => {
    mockServices = {
      config: {
        get: jest.fn(),
      },
      backup: {
        createBackup: jest.fn(async () => ({ success: true })),
      },
      sync: {
        pushChanges: jest.fn(async () => ({ success: true })),
      },
    };

    scheduler = new SchedulerService(mockServices);
  });

  it('should trigger backup at end of day', async () => {
    // Test implementation...
  });
});
```

### Mocking Dependencies

Use Jest mocks for external dependencies:

```javascript
jest.mock('fs');
jest.mock('electron', () => ({
  app: {
    getPath: jest.fn(() => '/mock/path'),
  },
}));
```

## Integration Tests

Integration tests verify interactions between modules:

### Database Transaction Tests

```javascript
it('should create bill and update car status in transaction', () => {
  const car = carRepo.createCar({ ... });
  const bill = billRepo.createBill({
    car_id: car.id,
    buyer_name: 'John Doe',
    amount: 25000,
  });

  // Verify car status updated
  const updatedCar = carRepo.getCarById(car.id);
  expect(updatedCar.status).toBe('sold');

  // Verify change log entries for both
  const carChanges = changeLogRepo.getChangesByEntity('cars', car.id);
  const billChanges = changeLogRepo.getChangesByEntity('bills', bill.id);
  expect(carChanges.length).toBeGreaterThan(0);
  expect(billChanges.length).toBeGreaterThan(0);
});
```

### IPC Communication Tests

```javascript
it('should validate IPC payload and execute handler', async () => {
  const mockEvent = {};
  const invalidData = { username: 'test' }; // missing password

  const result = await ipcService.handleLogin(mockEvent, invalidData);

  expect(result.success).toBe(false);
  expect(result.error).toContain('password');
});
```

## E2E Tests

E2E tests use Spectron or Playwright to test the full application:

### Test Scenarios

#### 1. Admin Activation Flow

```javascript
test('admin activation flow', async () => {
  // 1. Launch app
  // 2. Verify first-run screen appears
  // 3. Enter admin credential
  // 4. Click "Activate as Admin Host"
  // 5. Verify admin dashboard loads
  // 6. Verify network service started
});
```

#### 2. Employee Discovery Flow

```javascript
test('employee discovers admin host', async () => {
  // 1. Start admin host in one instance
  // 2. Start employee client in another instance
  // 3. Click "Auto-Discover"
  // 4. Verify connection established
  // 5. Login as employee
  // 6. Verify cars list loads
});
```

#### 3. Car CRUD Flow

```javascript
test('create, update, delete car', async () => {
  // 1. Login as admin
  // 2. Navigate to Cars
  // 3. Click "Create Car"
  // 4. Fill form and submit
  // 5. Verify car appears in list
  // 6. Click "Edit"
  // 7. Update details and save
  // 8. Verify changes reflected
  // 9. Click "Delete"
  // 10. Verify car removed
});
```

#### 4. Bill Creation Flow

```javascript
test('create bill and generate PDF', async () => {
  // 1. Login as employee
  // 2. Select available car
  // 3. Click "Create Bill"
  // 4. Fill buyer information
  // 5. Submit
  // 6. Verify car status changed to "sold"
  // 7. Verify PDF generated
  // 8. Click "Print Bill"
  // 9. Verify PDF opens
});
```

#### 5. Backup Flow

```javascript
test('manual backup and sync', async () => {
  // 1. Login as admin
  // 2. Navigate to "Backup & Sync"
  // 3. Click "Run Backup & Push Now"
  // 4. Wait for completion
  // 5. Verify backup file created
  // 6. Verify backup record in database
  // 7. Verify sync attempted (if endpoint configured)
});
```

### Running E2E Tests

E2E tests require a full Electron environment:

```bash
npm run test:e2e
```

Note: E2E tests may take several minutes to run.

## Test Coverage Goals

Target coverage:

- **Repositories**: 90%+
- **Services**: 80%+
- **IPC Handlers**: 70%+
- **Utilities**: 90%+
- **Overall**: 75%+

Critical paths (must be 100%):
- User/Employee max limit enforcement
- Password hashing
- Change log transactions
- Backup creation
- End-of-day detection

## Manual Testing Scenarios

Some scenarios are best tested manually:

### 1. Network Discovery

**Setup:**
- 2 physical machines on same LAN
- Admin host on machine 1
- Employee client on machine 2

**Test:**
1. Start admin host, verify server started
2. Start employee client, click auto-discover
3. Verify employee client finds admin host
4. Verify connection established
5. Test manual IP entry as fallback

### 2. End-of-Day Trigger

**Setup:**
- Set working hours to trigger in 2 minutes
- Watch scheduler logs

**Test:**
1. Wait for end-of-day time
2. Verify backup triggered automatically
3. Check backups directory for new file
4. Verify sync attempted
5. Check backup record in database

### 3. PDF Generation & Printing

**Test:**
1. Create a bill
2. Click "Print Bill"
3. Verify PDF opens in default viewer
4. Verify PDF contains correct information
5. Test actual printing to physical printer

### 4. TLS Certificate

**Test:**
1. Activate admin host
2. Check for `server.cert` and `server.key` files
3. Verify HTTPS server accessible from employee client
4. Test with self-signed cert warning (browser)

### 5. Backup Restore

**Test:**
1. Create test data (cars, bills, etc.)
2. Create backup
3. Delete/modify data
4. Restore from backup
5. Verify data restored correctly

## Acceptance Testing

Before deployment, run these acceptance tests:

### Critical Path Tests

- [ ] Admin activation with valid credential succeeds
- [ ] Admin activation with invalid credential fails
- [ ] Employee auto-discovery works on LAN
- [ ] Manual host connection works
- [ ] Admin can create users (up to 5)
- [ ] 6th user creation fails with error
- [ ] Admin can create employees (up to 4)
- [ ] 5th employee creation fails with error
- [ ] Cars can be created, updated, deleted
- [ ] Bills can be created
- [ ] Bill creation marks car as sold
- [ ] PDF generated for bill
- [ ] Change log entries created for mutations
- [ ] Manual backup creates file
- [ ] Backup file is compressed
- [ ] Backup record saved in database
- [ ] Sync pushes unsynced changes (if endpoint configured)
- [ ] End-of-day detection triggers at correct time
- [ ] Working days honored (Friday is non-working)
- [ ] Seasonal hours respected (summer vs winter)

### Security Tests

- [ ] Passwords stored as hashes (not plaintext)
- [ ] Invalid credentials rejected
- [ ] IPC channels validated
- [ ] Unauthorized operations blocked
- [ ] SQL injection attempts fail (parameterized queries)
- [ ] TLS enabled for network traffic

### Performance Tests

- [ ] Application starts within 5 seconds
- [ ] Car list loads within 1 second (100 cars)
- [ ] Bill creation completes within 2 seconds
- [ ] PDF generation completes within 3 seconds
- [ ] Backup creation completes within 10 seconds (for 10 MB database)
- [ ] Sync completes within 5 seconds (for 100 changes)

## Continuous Integration

Tests run automatically on every commit via GitHub Actions:

```yaml
# See .github/workflows/build.yml
- Run linter
- Run unit tests
- Generate coverage report
- Build application
```

## Test Data

### Sample Data for Testing

Create sample data for development/testing:

```javascript
// Seeds can be added to DatabaseService migrations
{
  name: '999_test_data',
  sql: `
    INSERT INTO cars (vin, make, model, year, status) VALUES
    ('TEST001', 'Toyota', 'Camry', 2024, 'available'),
    ('TEST002', 'Honda', 'Accord', 2023, 'available'),
    ('TEST003', 'Ford', 'F-150', 2024, 'sold');
  `,
}
```

## Debugging Tests

### View Test Output

```bash
npm test -- --verbose
```

### Run Specific Test

```bash
npm test -- UserRepository.test.js
```

### Debug in VS Code

Add to `.vscode/launch.json`:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Jest Tests",
  "program": "${workspaceFolder}/node_modules/.bin/jest",
  "args": ["--runInBand"],
  "console": "integratedTerminal"
}
```

## Test Best Practices

1. **Isolate tests**: Each test should be independent
2. **Use descriptive names**: Test names should describe what is being tested
3. **Arrange-Act-Assert**: Structure tests clearly
4. **Mock external dependencies**: Don't make real network calls or file I/O in unit tests
5. **Clean up**: Always clean up resources (close databases, etc.)
6. **Test edge cases**: Test boundaries, null values, errors
7. **Keep tests fast**: Unit tests should run in milliseconds

## Future Testing Enhancements

- [ ] Add visual regression tests (Playwright screenshots)
- [ ] Add performance benchmarks
- [ ] Add load tests (1000+ cars, bills)
- [ ] Add security penetration tests
- [ ] Add accessibility tests (a11y)
- [ ] Add mutation testing (Stryker)

