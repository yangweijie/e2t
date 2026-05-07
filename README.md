# E2T Converter

Electron to Tauri migration tool - Analyze, Convert, Verify

## Features

- **Analyze**: Scan Electron projects and generate migration feasibility reports
- **Convert**: Automatically convert Electron code to Tauri equivalents
- **Verify**: Validate migration results and generate fidelity reports

## Installation

```bash
npm install
npm run build
```

## Usage

### Analyze Project

```bash
# Generate markdown report
e2t analyze ./my-electron-app

# Generate HTML report
e2t analyze ./my-electron-app --format html --output report.html

# Generate JSON report
e2t analyze ./my-electron-app --format json --output report.json
```

### Convert Project

```bash
# Full conversion
e2t convert ./my-electron-app

# Convert specific modules
e2t convert ./my-electron-app --module ipc,tray

# Dry run (show changes without applying)
e2t convert ./my-electron-app --dry-run

# Skip backup branch creation
e2t convert ./my-electron-app --skip-backup
```

### Verify Migration

```bash
# Run full verification
e2t verify ./my-tauri-app

# Skip build verification
e2t verify ./my-tauri-app --skip-build

# Generate report file
e2t verify ./my-tauri-app --output fidelity-report.json
```

## Development

```bash
# Run in development mode
npm run cli analyze ./test-project

# Run tests
npm test

# Watch mode
npm run dev
```

## Architecture

```
src/
├── cli/              # CLI commands
├── core/             # Type definitions
├── analyzers/        # AST parsing and analysis
├── converters/       # Code conversion engines
├── mappers/          # API mapping database
├── reporters/        # Report generation
├── verifiers/        # Verification engines
├── utils/            # Utility functions
└── templates/        # Code templates
```

## API Mapping

The tool includes a comprehensive mapping database for Electron APIs to Tauri equivalents:

- **P0 (Must Support)**: ipcMain, ipcRenderer, BrowserWindow, dialog, Notification, Tray, etc.
- **P1 (Should Support)**: webContents, protocol, net, powerMonitor, etc.
- **P2 (Optional)**: nativeAddon, BrowserView, session, etc.

## License

MIT
