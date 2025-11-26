# Packaging and Distribution Guide

This document describes how to build and package the Car Showroom System as a portable Windows executable.

## Prerequisites

- Node.js 18+ and npm
- Windows machine (for Windows builds) or wine on Linux/macOS
- All dependencies installed (`npm install`)

## Build Commands

### Development Build

Build the React renderer for production:

```bash
npm run build
```

This compiles the React application into the `build/` directory.

### Portable Executable

Create a single portable Windows executable:

```bash
npm run build:portable
```

This command:
1. Builds the React renderer (`npm run build`)
2. Packages the application with electron-builder
3. Creates a portable .exe in `dist/` directory

**Output:** `dist/CarShowroom-1.0.0-portable.exe`

### Installer (NSIS)

Create a Windows installer:

```bash
npm run build:installer
```

**Output:** `dist/CarShowroom Setup 1.0.0.exe`

## electron-builder Configuration

The build configuration is in `package.json` under the `build` key:

```json
{
  "build": {
    "appId": "com.carshowroom.app",
    "productName": "CarShowroom",
    "directories": {
      "output": "dist",
      "buildResources": "build"
    },
    "files": [
      "src/main/**/*",
      "build/**/*",
      "node_modules/**/*",
      "package.json"
    ],
    "win": {
      "target": [
        {
          "target": "portable",
          "arch": ["x64"]
        },
        {
          "target": "nsis",
          "arch": ["x64"]
        }
      ],
      "icon": "build/icon.ico"
    }
  }
}
```

### Key Configuration Options

- **appId**: Unique application identifier
- **productName**: Display name of the application
- **files**: Files to include in the build
- **win.target**: Build targets (portable and/or installer)
- **win.icon**: Application icon (place `icon.ico` in `build/` directory)

## Icon Requirements

For Windows builds, place an `.ico` file at `build/icon.ico`:

- Format: ICO
- Sizes: 16x16, 32x32, 48x48, 64x64, 128x128, 256x256 pixels
- Tool: Use [icoconvert.com](https://icoconvert.com/) or similar

## Build Output

After running `npm run build:portable`, you'll find:

```
dist/
  ├── CarShowroom-1.0.0-portable.exe  (portable executable)
  ├── win-unpacked/                    (unpacked files for debugging)
  └── builder-effective-config.yaml   (electron-builder config used)
```

## Reproducible Builds

To reproduce a build:

1. Clone the repository
2. Check out the specific tag/commit
3. Install exact dependencies: `npm ci`
4. Run the build: `npm run build:portable`

## Code Signing (Optional)

For production deployments, sign the executable with a code signing certificate:

### Using signtool (Windows)

```bash
signtool sign /f certificate.pfx /p password /t http://timestamp.digicert.com dist/*.exe
```

### Using electron-builder

Add to `package.json`:

```json
{
  "build": {
    "win": {
      "certificateFile": "path/to/certificate.pfx",
      "certificatePassword": "password"
    }
  }
}
```

**Note:** Certificate passwords should be stored as environment variables, not hardcoded.

## Running Unsigned Executables

If the executable is not code-signed, users may see Windows SmartScreen warnings:

### For IT Administrators

1. Click "More info" on the SmartScreen dialog
2. Click "Run anyway"
3. The executable will run normally

### Alternative: Add Exception

Add the executable to Windows Defender exclusions:

```powershell
Add-MpPreference -ExclusionPath "C:\Path\To\CarShowroom.exe"
```

## Portable Executable Behavior

The portable executable:

- Runs without installation
- Stores data in `%APPDATA%\CarShowroom\`
- Can be copied to any Windows machine (x64)
- Does not modify registry (except for user data)

## Customization

### Change Application Name

Update `package.json`:

```json
{
  "name": "your-app-name",
  "build": {
    "productName": "Your App Name"
  }
}
```

### Change Version

Update `package.json`:

```json
{
  "version": "1.0.1"
}
```

The version will be reflected in the output filename.

### Add Splash Screen

Create `build/splash.png` and add to electron-builder config:

```json
{
  "build": {
    "win": {
      "splashScreenImage": "build/splash.png"
    }
  }
}
```

## Testing the Build

Before distributing:

1. Test on a clean Windows VM
2. Verify first-run admin activation
3. Test employee client discovery
4. Create test data and verify backups
5. Check all CRUD operations
6. Verify PDF generation

## Troubleshooting

### Build fails with "cannot find module"

Run `npm ci` to install exact dependencies.

### Portable .exe doesn't run

- Check Windows version (requires Windows 10+)
- Verify x64 architecture
- Check Windows Defender/antivirus logs

### Application crashes on startup

Check logs in:
- `%APPDATA%\CarShowroom\logs\`
- Event Viewer (Windows Logs → Application)

### Large file size

The portable .exe includes Node.js and Electron runtime (~150-200 MB). This is normal.

To reduce size:
- Remove unused dependencies
- Use `asar` compression (enabled by default)
- Consider NSIS installer instead

## Distribution

### Internal Distribution (Customer)

1. Build the portable executable
2. Copy to shared drive or USB
3. Distribute to 4 machines
4. Provide first-run instructions (see README.md)

### Update Distribution

For updates:
1. Build new version with incremented version number
2. Distribute new executable
3. Users can replace old executable
4. Database and settings are preserved in `%APPDATA%`

## CI/CD Integration

See `.github/workflows/build.yml` for automated builds in GitHub Actions.

## Support

For build issues, check:
- electron-builder docs: https://www.electron.build/
- GitHub Issues
- Developer documentation in `docs/developer-guide.md`

