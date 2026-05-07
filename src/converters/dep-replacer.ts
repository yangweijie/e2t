import * as fs from 'fs/promises';
import * as path from 'path';
import { ConversionChange } from '../core/types';
import { readFile, writeFile } from '../utils/file-utils';

interface DependencyMapping {
  electron: string;
  tauri: string;
  npmPackage?: string;
  cargoDependency?: string;
}

const DEPENDENCY_MAPPINGS: DependencyMapping[] = [
  {
    electron: 'electron-store',
    tauri: 'tauri-plugin-store',
    npmPackage: '@tauri-apps/plugin-store',
    cargoDependency: 'tauri-plugin-store = { version = "2" }'
  },
  {
    electron: 'electron-log',
    tauri: 'tauri-plugin-log',
    npmPackage: '@tauri-apps/plugin-log',
    cargoDependency: 'tauri-plugin-log = { version = "2" }'
  },
  {
    electron: 'electron-updater',
    tauri: 'tauri-plugin-updater',
    npmPackage: '@tauri-apps/plugin-updater',
    cargoDependency: 'tauri-plugin-updater = { version = "2" }'
  },
  {
    electron: 'electron-is-dev',
    tauri: 'tauri::is_dev()',
    npmPackage: '@tauri-apps/api'
  },
  {
    electron: 'electron-window-state',
    tauri: 'tauri-plugin-window-state',
    npmPackage: '@tauri-apps/plugin-window-state',
    cargoDependency: 'tauri-plugin-window-state = { version = "2" }'
  }
];

export async function replaceDependencies(
  projectDir: string
): Promise<{ changes: ConversionChange[]; newDependencies: string[] }> {
  const changes: ConversionChange[] = [];
  const newDependencies: string[] = [];
  
  const packageJsonPath = path.join(projectDir, 'package.json');
  const packageJson = JSON.parse(await readFile(packageJsonPath));
  
  const dependencies = packageJson.dependencies || {};
  const devDependencies = packageJson.devDependencies || {};
  
  for (const mapping of DEPENDENCY_MAPPINGS) {
    const inDeps = dependencies[mapping.electron];
    const inDevDeps = devDependencies[mapping.electron];
    
    if (inDeps || inDevDeps) {
      if (inDeps) {
        delete packageJson.dependencies[mapping.electron];
      }
      if (inDevDeps) {
        delete packageJson.devDependencies[mapping.electron];
      }
      
      if (mapping.npmPackage) {
        if (!packageJson.dependencies) packageJson.dependencies = {};
        packageJson.dependencies[mapping.npmPackage] = '^2.0.0';
        newDependencies.push(mapping.npmPackage);
      }
      
      changes.push({
        type: 'modified',
        file: 'package.json',
        line: 0,
        description: `Replace ${mapping.electron} with ${mapping.tauri}`,
        originalCode: `"${mapping.electron}": "${inDeps || inDevDeps}"`,
        convertedCode: mapping.npmPackage ? `"${mapping.npmPackage}": "^2.0.0"` : 'removed',
        conversionType: 'automatic'
      });
    }
  }
  
  await writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2));
  
  return { changes, newDependencies };
}

export async function updateCargoDependencies(
  tauriDir: string,
  plugins: string[]
): Promise<ConversionChange[]> {
  const changes: ConversionChange[] = [];
  const cargoPath = path.join(tauriDir, 'Cargo.toml');
  
  let content = await readFile(cargoPath);
  
  for (const plugin of plugins) {
    const mapping = DEPENDENCY_MAPPINGS.find(m => m.npmPackage === plugin);
    if (mapping && mapping.cargoDependency) {
      if (!content.includes(mapping.cargoDependency)) {
        const dependenciesSection = content.match(/\[dependencies\]/);
        if (dependenciesSection) {
          const insertIndex = dependenciesSection.index! + dependenciesSection[0].length;
          content = content.slice(0, insertIndex) + '\n' + mapping.cargoDependency + content.slice(insertIndex);
          
          changes.push({
            type: 'added',
            file: 'Cargo.toml',
            line: 0,
            description: `Add ${mapping.cargoDependency}`,
            convertedCode: mapping.cargoDependency,
            conversionType: 'automatic'
          });
        }
      }
    }
  }
  
  await writeFile(cargoPath, content);
  
  return changes;
}

export async function replaceImports(
  filePath: string,
  mappings: Record<string, string>
): Promise<ConversionChange[]> {
  const changes: ConversionChange[] = [];
  let content = await readFile(filePath);
  
  for (const [electronImport, tauriImport] of Object.entries(mappings)) {
    const importRegex = new RegExp(`import\\s+.*\\s+from\\s+['"]${electronImport}['"]`, 'g');
    const matches = content.match(importRegex);
    
    if (matches) {
      for (const match of matches) {
        content = content.replace(match, match.replace(electronImport, tauriImport));
        
        changes.push({
          type: 'modified',
          file: filePath,
          line: 0,
          description: `Replace import from ${electronImport} to ${tauriImport}`,
          originalCode: match,
          convertedCode: match.replace(electronImport, tauriImport),
          conversionType: 'automatic'
        });
      }
    }
  }
  
  await writeFile(filePath, content);
  
  return changes;
}
