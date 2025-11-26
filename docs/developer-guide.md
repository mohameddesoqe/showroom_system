# Developer Guide

## Project Structure

```
deskapp/
├── config/
│   └── default.json          # Application configuration
├── src/
│   ├── main/                 # Electron main process
│   │   ├── index.js         # Application entry point
│   │   ├── preload.js       # IPC security boundary
│   │   ├── repositories/    # Data access layer
│   │   │   ├── BaseRepository.js
│   │   │   ├── UserRepository.js
│   │   │   ├── EmployeeRepository.js
│   │   │   ├── CarRepository.js
│   │   │   ├── BillRepository.js
│   │   │   ├── ChangeLogRepository.js
│   │   │   ├── BackupRepository.js
│   │   │   └── AppStateRepository.js
│   │   ├── services/        # Business logic layer
│   │   │   ├── AuthService.js
│   │   │   ├── DatabaseService.js
│   │   │   ├── NetworkService.js
│   │   │   ├── BackupService.js
│   │   │   ├── SyncService.js
│   │   │   ├── SchedulerService.js
│   │   │   ├── PDFService.js
│   │   │   ├── IPCService.js
│   │   │   └── ConfigService.js
│   │   └── utils/
│   │       └── tlsUtils.js  # TLS certificate generation
│   └── renderer/            # React application
│       ├── index.jsx        # Renderer entry point
│       ├── App.jsx          # Main app component
│       ├── components/      # React components
│       └── styles/          # CSS files
├── docs/                    # Documentation
├── e2e/                     # End-to-end tests
├── build/                   # Build resources (icons)
├── dist/                    # Built executables (gitignored)
├── package.json            # Dependencies and scripts
├── webpack.config.js       # Webpack configuration
├── .eslintrc.json         # ESLint configuration
└── .prettierrc.json       # Prettier configuration
```

## Development Workflow

### 1. Initial Setup

```bash
# Clone repository
git clone <repository-url>
cd deskapp

# Install dependencies
npm install

# Run development mode
npm run dev
```

### 2. Code Style

We use ESLint + Prettier + JSDoc for code quality:

```bash
# Lint code
npm run lint

# Auto-fix linting issues
npm run lint:fix

# Format code
npm run format

# Check formatting
npm run format:check
```

### 3. Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run E2E tests
npm run test:e2e

# Run tests with coverage
npm test -- --coverage
```

## Adding New Features

### Adding a New Entity (e.g., "Customer")

#### 1. Database Migration

Add a migration in `DatabaseService.js`:

```javascript
{
  name: '003_add_customers',
  sql: `
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `,
}
```

#### 2. Create Repository

Create `src/main/repositories/CustomerRepository.js`:

```javascript
const BaseRepository = require('./BaseRepository');

class CustomerRepository extends BaseRepository {
  constructor(db, changeLogRepository) {
    super(db, 'customers', changeLogRepository);
  }

  createCustomer(customerData) {
    // Validation
    if (!customerData.name) {
      throw new Error('Name is required');
    }

    // Create with change log
    return this.create(customerData, true);
  }

  // Add other methods...
}

module.exports = CustomerRepository;
```

#### 3. Register Repository in Main Process

In `src/main/index.js`:

```javascript
const CustomerRepository = require('./repositories/CustomerRepository');

// In initializeServices():
services.repositories.customerRepository = new CustomerRepository(db, changeLogRepository);
```

#### 4. Add IPC Handlers

In `IPCService.js`:

```javascript
// Register handlers
this.registerHandler('customers:list', this.handleCustomersList.bind(this));
this.registerHandler('customers:create', this.handleCustomersCreate.bind(this));

// Implement handlers
async handleCustomersList() {
  this.services.auth.requirePermission('customers:read');
  const customers = this.services.repositories.customerRepository.findAll();
  return { success: true, data: customers };
}
```

#### 5. Update Preload Whitelist

In `preload.js`, add channels:

```javascript
const ALLOWED_CHANNELS = {
  // ... existing channels
  'customers:list': true,
  'customers:create': true,
  // ...
};
```

#### 6. Create React Components

Create `src/renderer/components/CustomerManager.jsx` for UI.

### Changing Max Users/Employees Limits

#### Option 1: Configuration File

Edit `config/default.json`:

```json
{
  "app": {
    "maxUsers": 10,
    "maxEmployees": 8
  }
}
```

#### Option 2: Runtime Configuration

Add UI in admin config panel to update these values via IPC.

### Adding Car Attributes

Cars have a flexible `attributes` JSON field for custom properties:

```javascript
carRepository.createCar({
  vin: 'ABC123',
  make: 'Toyota',
  model: 'Camry',
  year: 2024,
  status: 'available',
  attributes: {
    color: 'Blue',
    mileage: 15000,
    transmission: 'Automatic',
    fuelType: 'Gasoline',
  },
});
```

To normalize attributes to relational tables (future improvement):

1. Create `car_attributes` table
2. Create many-to-many relationship
3. Update `CarRepository` to handle related inserts

## Module Communication

### IPC Communication

1. **Renderer → Main**:
   ```javascript
   const result = await window.electron.invoke('cars:create', carData);
   ```

2. **Main → Renderer** (for events):
   ```javascript
   mainWindow.webContents.send('backup:completed', backupData);
   ```

### Service Dependencies

Services are injected with dependencies:

```javascript
class BackupService {
  constructor(services, appDataPath) {
    this.services = services; // Access to all services
    this.appDataPath = appDataPath;
  }
  
  async createBackup() {
    // Can access other services
    const machineId = this.services.repositories.appStateRepository.getMachineId();
    // ...
  }
}
```

## Database Migrations

Migrations run automatically on app startup. To add a new migration:

1. Add to `DatabaseService.getMigrations()`:

```javascript
{
  name: '004_add_new_table',
  sql: `CREATE TABLE ...`,
}
```

2. Migrations are idempotent (use `IF NOT EXISTS`)
3. Never modify existing migrations
4. Always add new migrations for schema changes

## Configuration Management

Configuration is loaded from `config/default.json`:

```javascript
const value = services.config.get('app.maxUsers', defaultValue);
services.config.set('app.maxUsers', 10);
services.config.save();
```

## Error Handling Best Practices

1. **Use specific error messages**:
   ```javascript
   throw new Error('Cannot create user: maximum 5 users reached');
   ```

2. **Return error objects in IPC**:
   ```javascript
   return { success: false, error: error.message };
   ```

3. **Log errors**:
   ```javascript
   console.error('Failed to create backup:', error);
   ```

## Debugging

### Development Tools

- Electron DevTools: Automatically opened in dev mode
- React DevTools: Available via Chrome DevTools
- SQLite Browser: Use DB Browser for SQLite to inspect `data.db`

### Logging

Add debug logs:

```javascript
console.log('Creating user:', userData);
console.error('Error:', error);
```

In production, consider structured logging with `winston` or `pino`.

### Debugging Main Process

VS Code launch configuration:

```json
{
  "type": "node",
  "request": "launch",
  "name": "Electron Main",
  "runtimeExecutable": "${workspaceFolder}/node_modules/.bin/electron",
  "program": "${workspaceFolder}/src/main/index.js",
  "protocol": "inspector"
}
```

## Performance Considerations

### Database

- Use indexes for frequently queried columns
- Use transactions for multiple writes
- Use prepared statements (done automatically by better-sqlite3)

### React

- Use React.memo for expensive components
- Avoid unnecessary re-renders
- Use virtualization for long lists

### Electron

- Keep main process operations async where possible
- Don't block the UI thread
- Use web workers for heavy computations (if needed)

## Security Checklist

- [ ] All IPC channels whitelisted
- [ ] All IPC payloads validated
- [ ] Passwords hashed (never plaintext)
- [ ] SQL queries parameterized
- [ ] TLS enabled for network traffic
- [ ] Context isolation enabled
- [ ] Node integration disabled in renderer

## Common Tasks

### Change Admin Activation Credential

In `AuthService.js`:

```javascript
const ADMIN_ACTIVATION_CREDENTIAL = 'YourNewCredential123!';
```

### Add New Working Day

In `config/default.json`:

```json
{
  "workingHours": {
    "workingDays": ["saturday", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday"]
  }
}
```

### Change Backup Directory

In `config/default.json`:

```json
{
  "backup": {
    "directory": "custom_backup_path"
  }
}
```

### Add Remote Sync Endpoint

In `config/default.json`:

```json
{
  "sync": {
    "remoteEndpoint": "https://your-server.com/api/sync"
  }
}
```

## Troubleshooting

### Database Locked

- Close other connections to `data.db`
- Check if another app instance is running

### Port Already in Use

- Change port in `config/default.json`
- Kill process using the port

### mDNS Discovery Not Working

- Check firewall settings
- Ensure all machines on same subnet
- Use manual host entry as fallback

## Contributing Guidelines

1. **Branch Naming**: `feature/feature-name`, `bugfix/bug-name`
2. **Commit Messages**: Descriptive and concise
3. **Code Review**: All changes require review
4. **Tests**: Add tests for new features
5. **Documentation**: Update docs for API changes

## Resources

- [Electron Documentation](https://www.electronjs.org/docs)
- [React Documentation](https://react.dev/)
- [SQLite Documentation](https://sqlite.org/docs.html)
- [better-sqlite3 API](https://github.com/WiseLibs/better-sqlite3/blob/master/docs/api.md)

