# Car Showroom System - Architecture

## Overview

The Car Showroom System is a desktop application built with Electron, JavaScript, and React. It provides a multi-machine car inventory and sales management system with automatic backup and synchronization capabilities.

## Technology Stack

### Core Technologies

- **Electron 28+**: Desktop application framework
- **React 18**: UI library for renderer process
- **Node.js 18+**: Runtime environment
- **SQLite (better-sqlite3)**: Local database
- **JavaScript ES2020+**: Programming language (per client requirement)

### Key Libraries

- **bcrypt**: Password hashing
- **ajv**: JSON schema validation for IPC
- **PDFKit**: PDF bill generation
- **node-cron**: Task scheduling
- **bonjour-service**: mDNS service discovery
- **express**: REST API server
- **node-forge**: TLS certificate generation

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Electron Application                   │
├──────────────────────┬──────────────────────────────────┤
│   Renderer Process   │       Main Process               │
│   (React UI)         │   (Core Services & Database)     │
│                      │                                   │
│  ┌────────────────┐ │  ┌────────────────────────────┐  │
│  │  Components    │ │  │  Services                  │  │
│  │  - Login       │ │  │  - AuthService             │  │
│  │  - Dashboard   │ │  │  - DatabaseService         │  │
│  │  - CarManager  │ │  │  - NetworkService          │  │
│  │  - BillManager │ │  │  - BackupService           │  │
│  └────────────────┘ │  │  - SyncService             │  │
│                      │  │  - SchedulerService        │  │
│         ↕ IPC        │  │  - PDFService              │  │
│  ┌────────────────┐ │  └────────────────────────────┘  │
│  │  Preload.js    │ │                                   │
│  │  (IPC Bridge)  │ │  ┌────────────────────────────┐  │
│  └────────────────┘ │  │  Repositories              │  │
│                      │  │  - UserRepository          │  │
│                      │  │  - EmployeeRepository      │  │
│                      │  │  - CarRepository           │  │
│                      │  │  - BillRepository          │  │
│                      │  │  - ChangeLogRepository     │  │
│                      │  │  - BackupRepository        │  │
│                      │  │  - AppStateRepository      │  │
│                      │  └────────────────────────────┘  │
│                      │                ↕                  │
│                      │  ┌────────────────────────────┐  │
│                      │  │  SQLite Database           │  │
│                      │  │  (data.db)                 │  │
│                      │  └────────────────────────────┘  │
└──────────────────────┴──────────────────────────────────┘
```

### Network Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Admin Host Machine                    │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Electron App (Admin Mode)                         │ │
│  │  - REST API Server (HTTPS on port 8443)           │ │
│  │  - mDNS Advertisement                              │ │
│  │  - UDP Broadcast (port 8444)                       │ │
│  │  - SQLite Database (master)                        │ │
│  │  - Backup & Sync Scheduler                         │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────┬───────────────────────────────┘
                          │ LAN (mDNS/UDP discovery)
                          │ HTTPS REST API
            ┌─────────────┼─────────────┐
            │             │             │
┌───────────▼───┐  ┌──────▼──────┐  ┌──▼───────────┐
│  Employee     │  │  Employee   │  │  Employee    │
│  Client 1     │  │  Client 2   │  │  Client 3    │
│               │  │             │  │              │
│  - Discovers  │  │  - Reads    │  │  - Creates   │
│    Admin Host │  │    cars     │  │    bills     │
│  - REST calls │  │  - Submits  │  │  - Prints    │
│    to host    │  │    changes  │  │    PDFs      │
└───────────────┘  └─────────────┘  └──────────────┘
```

## Design Patterns

### Repository Pattern

All database access goes through repository classes that encapsulate CRUD operations and business logic.

**Benefits:**
- Separation of concerns
- Testability (easy to mock)
- Business rule enforcement at the data layer

**Example:**
```javascript
class UserRepository extends BaseRepository {
  createUser(userData) {
    // Enforce max users limit
    if (this.count() >= this.maxUsers) {
      throw new Error('Max users reached');
    }
    // Create user and log change
    return this.create(userData, true);
  }
}
```

### Service Layer Pattern

Business logic and coordination between repositories is handled by service classes.

**Services:**
- **AuthService**: Authentication and authorization
- **NetworkService**: Admin host server and client discovery
- **BackupService**: Database backup creation and restoration
- **SyncService**: Change log synchronization
- **SchedulerService**: Scheduled tasks (end-of-day)
- **PDFService**: Bill PDF generation

### Observer Pattern (IPC)

The preload script exposes a whitelist of IPC channels. The main process registers handlers that validate input and execute service methods.

**Security Benefits:**
- Context isolation between main and renderer
- Schema validation (ajv)
- Permission checking

## Data Flow

### 1. User Authentication Flow

```
1. User enters credentials in LoginScreen (Renderer)
   ↓
2. IPC call: auth:login → Preload validates channel
   ↓
3. IPCService.handleLogin → AuthService.login
   ↓
4. UserRepository.verifyCredentials (checks password hash)
   ↓
5. Session created in AuthService
   ↓
6. Response sent back to renderer
   ↓
7. Renderer updates UI to show dashboard
```

### 2. Admin Activation Flow (First Run)

```
1. Admin enters activation credential
   ↓
2. IPC: auth:activateAdmin
   ↓
3. AuthService verifies credential (hardcoded constant)
   ↓
4. Generate machine_id (UUID)
   ↓
5. Set is_admin_host = true in app_state table
   ↓
6. Save machine_id
   ↓
7. On app restart → NetworkService.startAdminHost()
   ↓
8. Generate self-signed TLS cert
   ↓
9. Start Express HTTPS server
   ↓
10. Start mDNS advertisement and UDP broadcast
```

### 3. Car Creation with Change Log

```
1. Admin creates car in UI
   ↓
2. IPC: cars:create → CarRepository.createCar
   ↓
3. Database transaction begins
   ↓
4. INSERT INTO cars (...)
   ↓
5. ChangeLogRepository.logChange('cars', carId, 'create', payload)
   ↓
6. Transaction commits
   ↓
7. Car and change_log entry persisted atomically
```

### 4. End-of-Day Backup & Sync Flow

```
┌─ SchedulerService (runs every minute) ─┐
│                                         │
│  1. Check if end of working day         │
│     - Get current season (summer/winter)│
│     - Check if working day              │
│     - Check time matches end time       │
│                                         │
│  2. If end of day:                      │
│     ↓                                   │
│     BackupService.createBackup()        │
│     - Copy data.db to timestamped file  │
│     - Compress with gzip                │
│     - Record in backups table           │
│                                         │
│  3. If backup successful:               │
│     ↓                                   │
│     SyncService.pushChanges()           │
│     - Get unsynced change_log entries   │
│     - POST to remote endpoint           │
│     - Mark entries as synced            │
│                                         │
└─────────────────────────────────────────┘
```

## Security Model

### 1. IPC Security

- **Context Isolation**: Renderer cannot access Node.js APIs directly
- **Preload Whitelist**: Only approved channels allowed
- **Schema Validation**: All IPC payloads validated with ajv
- **Permission Checks**: AuthService checks permissions before operations

### 2. Password Security

- **Hashing**: bcrypt with 10 rounds
- **No Plaintext Storage**: Only password_hash stored
- **Sanitized Responses**: Password hashes removed from API responses

### 3. Network Security

- **TLS/HTTPS**: All LAN traffic encrypted with self-signed certs
- **Authentication**: Admin activation credential required
- **Client Limit**: Max 3 concurrent employee clients
- **No External Exposure**: Server binds to LAN only (0.0.0.0, not exposed to internet)

### 4. Database Security

- **Parameterized Queries**: All queries use prepared statements (SQL injection protection)
- **Transaction Isolation**: ACID compliance for data consistency
- **Foreign Keys Enabled**: Referential integrity enforced

## Scalability Considerations

### Current Limitations

- **Max Users**: 5 (configurable)
- **Max Employees**: 4 (configurable)
- **Max Concurrent Clients**: 3 (configurable)
- **Single Admin Host**: No horizontal scaling

### Future Improvements

1. **Multi-Host Support**: Leader election for backup/sync
2. **Cloud Sync**: Real-time sync to cloud database
3. **Mobile Clients**: React Native app with REST API
4. **Car Attributes Schema**: Normalize JSON attributes to relational tables
5. **Audit Log**: Separate audit_log table for compliance

## Technology Choice: JavaScript vs TypeScript

**Client Requirement**: JavaScript (ES2020+)

**Justification for JavaScript:**
- Client team familiar with JavaScript
- Faster initial development (no compilation step)
- Simpler build toolchain
- JSDoc provides type hints for IDEs

**If TypeScript is Preferred:**
- **Type Safety**: Catch errors at compile time
- **Better Refactoring**: IDE support for renames, etc.
- **Interfaces**: Define contracts between modules
- **Tooling**: Better autocomplete and IntelliSense

**Recommendation**: For future iterations or larger teams, consider migrating to TypeScript for improved maintainability.

## Testing Strategy

### Unit Tests (Jest)

- Repository business logic (max limits, validation)
- Service methods (mocked dependencies)
- Utility functions (date calculations, etc.)

### Integration Tests

- IPC communication (mock electron)
- Database transactions
- Change log creation

### E2E Tests (Spectron/Playwright)

- Full application flow (login → CRUD → logout)
- Multi-machine scenarios (admin + employee)
- Backup and restore

### Manual Testing

- Network discovery on real LAN
- PDF generation and printing
- End-of-day trigger at actual time

## Deployment Model

### Single Executable Deployment

- One portable .exe file
- Embedded Node.js and Electron runtime
- No separate installation required
- Data stored in %APPDATA%\CarShowroom\

### First-Run Behavior

- No database → Show first-run screen
- Admin mode: Enter activation credential
- Employee mode: Auto-discover or manual host entry

### Update Strategy

- Replace executable
- Database migrations run on startup
- No data loss (migrations are non-destructive)

## Error Handling

### Strategies

1. **Try-Catch at Service Layer**: All service methods wrapped
2. **IPC Error Responses**: Standard { success, error } format
3. **User-Friendly Messages**: Technical errors translated to user messages
4. **Logging**: Console errors in development, file logs in production

### Example

```javascript
try {
  const result = await this.services.backup.createBackup();
  return { success: true, data: result };
} catch (error) {
  console.error('Backup failed:', error);
  return { success: false, error: error.message };
}
```

## Monitoring and Observability

### Current Approach

- Console logging (development)
- User-facing status indicators (sync status, backup status)
- Error messages in UI

### Future Enhancements

- Structured logging (winston, pino)
- Log aggregation (send to central server)
- Metrics (backup times, sync failures, etc.)
- Health checks (database connection, disk space)

## References

- Electron Security Best Practices: https://www.electronjs.org/docs/latest/tutorial/security
- SQLite Best Practices: https://sqlite.org/bestpractice.html
- Node.js Coding Style: https://github.com/felixge/node-style-guide

