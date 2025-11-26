# Car Showroom System

Production-ready desktop application for managing a car showroom across a local network. Built with Electron + JavaScript + React.

## Quick Start

### Prerequisites

- Node.js 18+ and npm
- Windows OS (for production deployment)
- Network connectivity for multi-machine setup

### Development Setup

1. **Install dependencies:**

```bash
npm install
```

2. **Run in development mode:**

```bash
npm run dev
```

This starts the Electron app with hot-reload enabled for the renderer process.

### Building

**Build portable executable (single .exe):**

```bash
npm run build:portable
```

The portable executable will be created in `dist/` directory.

**Build installer:**

```bash
npm run build:installer
```

### Testing

**Run unit tests:**

```bash
npm test
```

**Run tests in watch mode:**

```bash
npm run test:watch
```

**Run E2E tests:**

```bash
npm run test:e2e
```

### Code Quality

**Lint code:**

```bash
npm run lint
```

**Auto-fix linting issues:**

```bash
npm run lint:fix
```

**Format code:**

```bash
npm run format
```

**Check formatting:**

```bash
npm run format:check
```

## First Run Setup

### Admin Host Setup

1. Run the application on the designated admin machine
2. On first launch, select "Activate as Admin Host"
3. Enter the provided admin credential
4. The machine will become the central server

### Employee Client Setup

1. Run the application on employee machines
2. On first launch, select "Connect to Admin Host"
3. Use auto-discovery or manually enter admin host IP:Port
4. Login with employee credentials

## Project Structure

```
deskapp/
├── config/              # Configuration files
├── docs/                # Developer documentation
├── src/
│   ├── main/            # Electron main process
│   │   ├── services/    # Core services (DB, network, scheduler)
│   │   ├── index.js     # Main entry point
│   │   └── preload.js   # IPC bridge (security boundary)
│   └── renderer/        # React application
│       ├── components/  # React components
│       └── styles/      # CSS styles
├── e2e/                 # E2E tests
├── build/               # Build resources (icons, etc.)
└── dist/                # Built executables
```

## Features

- **Role-based Access Control**: Admin, Employee, and User roles
- **Multi-machine Support**: 1 Admin + up to 3 Employee clients on LAN
- **Car Management**: CRUD operations with status tracking (available, reserved, sold)
- **Bill Generation**: Create and print bills as PDFs
- **Automated Backups**: Daily backups at end-of-working-day
- **Remote Sync**: Push change logs to remote endpoint
- **Working Hours**: Configurable seasonal working hours
- **Secure Communication**: TLS-encrypted LAN traffic

## Configuration

Configuration file: `config/default.json`

Key settings:
- `app.maxUsers`: Maximum users (default: 5)
- `app.maxEmployees`: Maximum employees (default: 4)
- `app.maxClients`: Maximum concurrent employee clients (default: 3)
- `workingHours.seasons`: Seasonal working hours
- `backup.directory`: Backup location
- `server.port`: Admin host port

## Documentation

See `docs/` directory for comprehensive documentation:

- **architecture.md**: System design and architecture
- **developer-guide.md**: Development guidelines
- **packaging.md**: Build and packaging instructions
- **operations.md**: Deployment and operations guide
- **testing.md**: Testing strategy and scenarios

## License

MIT License - See LICENSE file for details

## Support

For issues and questions, refer to the documentation in `docs/` directory.
