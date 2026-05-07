import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { BuildVerification, FeatureCoverage, FidelityReport, ElectronAPIUsage } from '../core/types';
import { readFile } from '../utils/file-utils';

const execAsync = promisify(exec);

export async function verifyBuild(tauriDir: string): Promise<BuildVerification> {
  const errors: string[] = [];
  const warnings: string[] = [];
  let cargoBuild = false;
  let tauriBuild = false;

  try {
    await execAsync('cargo build', { cwd: tauriDir });
    cargoBuild = true;
  } catch (error: any) {
    errors.push(`Cargo build failed: ${error.message}`);
  }

  if (cargoBuild) {
    try {
      await execAsync('cargo tauri build', { cwd: tauriDir });
      tauriBuild = true;
    } catch (error: any) {
      errors.push(`Tauri build failed: ${error.message}`);
    }
  }

  return {
    success: cargoBuild && tauriBuild,
    cargoBuild,
    tauriBuild,
    errors,
    warnings
  };
}

export async function analyzeFeatureCoverage(
  electronUsages: ElectronAPIUsage[],
  tauriDir: string
): Promise<FeatureCoverage> {
  const totalAPIs = electronUsages.length;
  const coveredAPIs: string[] = [];
  const uncoveredAPIs: string[] = [];
  const partiallyCoveredAPIs: string[] = [];

  const tauriFiles = await findTauriFiles(tauriDir);
  const tauriContent = await readAllFiles(tauriFiles);

  for (const usage of electronUsages) {
    const electronAPI = usage.api.method;
    const tauriEquivalent = getTauriEquivalent(electronAPI);

    if (tauriEquivalent) {
      if (tauriContent.includes(tauriEquivalent)) {
        coveredAPIs.push(electronAPI);
      } else {
        partiallyCoveredAPIs.push(electronAPI);
      }
    } else {
      uncoveredAPIs.push(electronAPI);
    }
  }

  return {
    totalAPIs,
    coveredAPIs: coveredAPIs.length,
    coveragePercentage: totalAPIs > 0 ? (coveredAPIs.length / totalAPIs) * 100 : 100,
    uncoveredAPIs,
    partiallyCoveredAPIs
  };
}

function getTauriEquivalent(electronAPI: string): string | null {
  const mapping: Record<string, string> = {
    'ipcMain.handle': '#[tauri::command]',
    'ipcRenderer.invoke': 'invoke',
    'BrowserWindow': 'Window',
    'dialog.showOpenDialog': 'dialog().file()',
    'Notification': 'notification().builder()',
    'Tray': 'TrayIconBuilder',
    'shell.openExternal': 'opener().open_url',
    'clipboard.readText': 'clipboard().read_text',
    'globalShortcut.register': 'global_shortcut().on_shortcut',
    'Menu': 'Menu::with_items'
  };

  return mapping[electronAPI] || null;
}

async function findTauriFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory() && !['target', 'node_modules'].includes(entry.name)) {
      const subFiles = await findTauriFiles(fullPath);
      files.push(...subFiles);
    } else if (entry.isFile() && (entry.name.endsWith('.rs') || entry.name.endsWith('.json'))) {
      files.push(fullPath);
    }
  }

  return files;
}

async function readAllFiles(files: string[]): Promise<string> {
  let content = '';
  for (const file of files) {
    try {
      content += await readFile(file) + '\n';
    } catch {
    }
  }
  return content;
}

export async function generateFidelityReport(
  projectName: string,
  electronUsages: ElectronAPIUsage[],
  tauriDir: string
): Promise<FidelityReport> {
  const buildVerification = await verifyBuild(tauriDir);
  const featureCoverage = await analyzeFeatureCoverage(electronUsages, tauriDir);

  const manualItems = electronUsages
    .filter(u => !getTauriEquivalent(u.api.method))
    .map(u => ({
      file: u.file,
      description: `${u.api.method} requires manual migration`,
      priority: 'high' as const
    }));

  const riskAssessment: string[] = [];
  if (featureCoverage.uncoveredAPIs.length > 0) {
    riskAssessment.push(`${featureCoverage.uncoveredAPIs.length} APIs have no direct Tauri equivalent`);
  }
  if (!buildVerification.success) {
    riskAssessment.push('Build verification failed');
  }

  const overallScore = calculateOverallScore(buildVerification, featureCoverage);

  return {
    projectName,
    buildVerification,
    featureCoverage,
    manualItems,
    riskAssessment,
    overallScore
  };
}

function calculateOverallScore(
  build: BuildVerification,
  coverage: FeatureCoverage
): number {
  let score = 0;

  if (build.success) score += 40;
  else if (build.cargoBuild) score += 20;

  score += coverage.coveragePercentage * 0.6;

  return Math.round(Math.min(100, Math.max(0, score)));
}
