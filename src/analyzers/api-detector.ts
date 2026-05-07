import * as fs from 'fs/promises';
import * as path from 'path';
import { DependencyAnalysis, ProjectStructure } from '../core/types';

const ELECTRON_DEPENDENCIES = [
  'electron',
  'electron-store',
  'electron-log',
  'electron-updater',
  'electron-builder',
  'electron-packager',
  'electron-rebuild',
  'electron-devtools-installer',
  'electron-debug',
  'electron-is-dev',
  'electron-window-state',
  'electron-serve',
  'electron-squirrel-startup',
  'electron-reload',
  'electron-dl',
  'electron-context-menu',
  'electron-unhandled',
  'electron-timber',
  'electron-debug'
];

const REPLACEMENT_MAP: Record<string, { replacement: string; available: boolean; notes?: string }> = {
  'electron-store': {
    replacement: 'tauri-plugin-store',
    available: true,
    notes: 'Use @tauri-apps/plugin-store for persistent key-value storage'
  },
  'electron-log': {
    replacement: 'log (Rust) + tauri-plugin-log',
    available: true,
    notes: 'Use Rust log crate for backend, @tauri-apps/plugin-log for frontend'
  },
  'electron-updater': {
    replacement: 'tauri-plugin-updater',
    available: true,
    notes: 'Use @tauri-apps/plugin-updater for auto-updates'
  },
  'electron-builder': {
    replacement: 'tauri-cli',
    available: true,
    notes: 'Tauri has built-in bundler via cargo-tauri'
  },
  'electron-devtools-installer': {
    replacement: 'Built-in devtools',
    available: true,
    notes: 'Tauri includes devtools in development mode'
  },
  'electron-is-dev': {
    replacement: 'tauri::is_dev()',
    available: true,
    notes: 'Use Tauri API to check development mode'
  },
  'electron-window-state': {
    replacement: 'tauri-plugin-window-state',
    available: true,
    notes: 'Use @tauri-apps/plugin-window-state'
  },
  'electron-dl': {
    replacement: 'tauri-plugin-upload',
    available: true,
    notes: 'Use @tauri-apps/plugin-upload for file downloads'
  },
  'electron-context-menu': {
    replacement: 'Custom implementation',
    available: false,
    notes: 'Implement context menu using web APIs or Tauri menu plugin'
  }
};

export async function analyzeDependencies(projectDir: string): Promise<DependencyAnalysis> {
  const packageJsonPath = path.join(projectDir, 'package.json');
  const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
  
  const allDeps = {
    ...packageJson.dependencies,
    ...packageJson.devDependencies
  };
  
  const electronDeps = Object.keys(allDeps).filter(dep => 
    ELECTRON_DEPENDENCIES.includes(dep) || dep.startsWith('electron-')
  );
  
  const nodeDeps = Object.keys(allDeps).filter(dep => 
    !electronDeps.includes(dep) && !isBuiltinModule(dep)
  );
  
  const replacementMap: Record<string, { replacement: string; available: boolean; notes?: string }> = {};
  
  for (const dep of electronDeps) {
    if (REPLACEMENT_MAP[dep]) {
      replacementMap[dep] = REPLACEMENT_MAP[dep];
    } else {
      replacementMap[dep] = {
        replacement: 'Unknown',
        available: false,
        notes: `No known Tauri equivalent for ${dep}`
      };
    }
  }
  
  return {
    totalDependencies: Object.keys(allDeps).length,
    electronDependencies: electronDeps,
    nodeDependencies: nodeDeps,
    replacementMap
  };
}

function isBuiltinModule(name: string): boolean {
  const builtins = [
    'fs', 'path', 'os', 'crypto', 'http', 'https', 'net', 'stream',
    'buffer', 'child_process', 'cluster', 'dgram', 'dns', 'domain',
    'events', 'punycode', 'querystring', 'readline', 'string_decoder',
    'tls', 'tty', 'url', 'util', 'v8', 'vm', 'zlib'
  ];
  return builtins.includes(name);
}

export async function analyzeProjectStructure(projectDir: string): Promise<ProjectStructure> {
  const mainProcessFiles: string[] = [];
  const rendererProcessFiles: string[] = [];
  const preloadScripts: string[] = [];
  const configFiles: string[] = [];
  const testFiles: string[] = [];
  
  let totalFiles = 0;
  let totalLines = 0;
  
  const files = await findFiles(projectDir);
  
  for (const file of files) {
    totalFiles++;
    const content = await fs.readFile(file, 'utf-8');
    totalLines += content.split('\n').length;
    
    const relativePath = path.relative(projectDir, file);
    const ext = path.extname(file);
    
    if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
      if (relativePath.includes('preload') || relativePath.includes('bridge')) {
        preloadScripts.push(relativePath);
      } else if (relativePath.includes('main') || relativePath.includes('electron')) {
        mainProcessFiles.push(relativePath);
      } else if (relativePath.includes('test') || relativePath.includes('spec')) {
        testFiles.push(relativePath);
      } else {
        rendererProcessFiles.push(relativePath);
      }
    } else if (['.json', '.yaml', '.yml', '.toml'].includes(ext)) {
      configFiles.push(relativePath);
    }
  }
  
  return {
    rootDir: projectDir,
    mainProcessFiles,
    rendererProcessFiles,
    preloadScripts,
    configFiles,
    testFiles,
    totalFiles,
    totalLines
  };
}

async function findFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', 'build', '.git', '.next'].includes(entry.name)) {
        const subFiles = await findFiles(fullPath);
        files.push(...subFiles);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (['.js', '.jsx', '.ts', '.tsx', '.json', '.yaml', '.yml', '.toml'].includes(ext)) {
        files.push(fullPath);
      }
    }
  }
  
  return files;
}
