import { ElectronAPIUsage, ModuleAssessment, MigrationDifficulty, DependencyAnalysis } from '../core/types';

const DIFFICULTY_SCORES: Record<MigrationDifficulty, number> = {
  'easy': 1,
  'medium': 2,
  'hard': 4,
  'impossible': 10
};

const HOURS_PER_DIFFICULTY: Record<MigrationDifficulty, number> = {
  'easy': 0.5,
  'medium': 2,
  'hard': 8,
  'impossible': 40
};

export function assessModuleRisk(
  module: string,
  file: string,
  usages: ElectronAPIUsage[],
  dependencies: DependencyAnalysis
): ModuleAssessment {
  const difficulty = calculateDifficulty(usages, dependencies);
  const estimatedHours = calculateEstimatedHours(usages, difficulty);
  const blockers = identifyBlockers(usages, dependencies);
  const recommendations = generateRecommendations(usages, dependencies);
  
  return {
    module,
    file,
    difficulty,
    apiUsages: usages,
    estimatedHours,
    blockers,
    recommendations
  };
}

function calculateDifficulty(
  usages: ElectronAPIUsage[],
  dependencies: DependencyAnalysis
): MigrationDifficulty {
  if (usages.length === 0) return 'easy';
  
  const difficultyScores = usages.map(usage => {
    const conversionType = getConversionType(usage.api.method);
    return DIFFICULTY_SCORES[conversionType];
  });
  
  const avgDifficulty = difficultyScores.reduce((a, b) => a + b, 0) / difficultyScores.length;
  
  const hasNativeAddon = dependencies.electronDependencies.some(dep => 
    dep.includes('native') || dep.includes('addon') || dep.includes('node-gyp')
  );
  
  if (hasNativeAddon) return 'impossible';
  if (avgDifficulty >= 8) return 'hard';
  if (avgDifficulty >= 3) return 'medium';
  return 'easy';
}

function getConversionType(method: string): MigrationDifficulty {
  const easyMethods = [
    'ipcMain.handle', 'ipcMain.on', 'ipcRenderer.invoke', 'ipcRenderer.send',
    'app.getPath', 'app.quit', 'shell.openExternal', 'clipboard.readText',
    'clipboard.writeText', 'globalShortcut.register', 'Notification'
  ];
  
  const mediumMethods = [
    'BrowserWindow', 'dialog.showOpenDialog', 'dialog.showSaveDialog',
    'Tray', 'Menu', 'Menu.buildFromTemplate', 'autoUpdater'
  ];
  
  const hardMethods = [
    'webContents', 'protocol.registerSchemesAsPrivileged', 'net.request',
    'powerMonitor', 'nativeImage', 'screen.getPrimaryDisplay'
  ];
  
  if (easyMethods.includes(method)) return 'easy';
  if (mediumMethods.includes(method)) return 'medium';
  if (hardMethods.includes(method)) return 'hard';
  return 'medium';
}

function calculateEstimatedHours(
  usages: ElectronAPIUsage[],
  difficulty: MigrationDifficulty
): number {
  if (usages.length === 0) return 0;
  
  const baseHours = HOURS_PER_DIFFICULTY[difficulty];
  const usageFactor = Math.log2(usages.length + 1);
  
  return Math.ceil(baseHours * usageFactor);
}

function identifyBlockers(
  usages: ElectronAPIUsage[],
  dependencies: DependencyAnalysis
): string[] {
  const blockers: string[] = [];
  
  const nativeAddons = dependencies.electronDependencies.filter(dep => 
    dep.includes('native') || dep.includes('addon') || dep.includes('node-gyp')
  );
  if (nativeAddons.length > 0) {
    blockers.push(`Native addons detected: ${nativeAddons.join(', ')}. These must be rewritten in Rust.`);
  }
  
  const unsupportedAPIs = usages.filter(usage => 
    isUnsupportedAPI(usage.api.method)
  );
  if (unsupportedAPIs.length > 0) {
    blockers.push(`Unsupported APIs: ${unsupportedAPIs.map(u => u.api.method).join(', ')}`);
  }
  
  const contextMixing = usages.some(u => u.context === 'renderer' && u.api.category !== 'ipc');
  if (contextMixing) {
    blockers.push('Node.js APIs used in renderer process. Must be migrated to backend.');
  }
  
  return blockers;
}

function isUnsupportedAPI(method: string): boolean {
  const unsupported = [
    'nativeAddon',
    'BrowserView',
    'webContents.session',
    'child_process',
    'electron://'
  ];
  return unsupported.includes(method);
}

function generateRecommendations(
  usages: ElectronAPIUsage[],
  dependencies: DependencyAnalysis
): string[] {
  const recommendations: string[] = [];
  
  const ipcUsages = usages.filter(u => u.api.category === 'ipc');
  if (ipcUsages.length > 0) {
    recommendations.push('Start with IPC layer conversion. This is the foundation for other migrations.');
  }
  
  const dialogUsages = usages.filter(u => u.api.category === 'dialog');
  if (dialogUsages.length > 0) {
    recommendations.push('Dialog APIs can be converted automatically using tauri-plugin-dialog.');
  }
  
  const windowUsages = usages.filter(u => u.api.category === 'window');
  if (windowUsages.length > 0) {
    recommendations.push('Window configuration needs to be moved to taururi.conf.json.');
  }
  
  const unavailableDeps = Object.entries(dependencies.replacementMap)
    .filter(([_, info]) => !info.available)
    .map(([dep, _]) => dep);
  
  if (unavailableDeps.length > 0) {
    recommendations.push(`Dependencies without direct replacement: ${unavailableDeps.join(', ')}. Consider alternative approaches.`);
  }
  
  return recommendations;
}

export function calculateOverallDifficulty(modules: ModuleAssessment[]): MigrationDifficulty {
  if (modules.length === 0) return 'easy';
  
  const hasImpossible = modules.some(m => m.difficulty === 'impossible');
  if (hasImpossible) return 'impossible';
  
  const hasHard = modules.some(m => m.difficulty === 'hard');
  if (hasHard) return 'hard';
  
  const hasMedium = modules.some(m => m.difficulty === 'medium');
  if (hasMedium) return 'medium';
  
  return 'easy';
}

export function calculateTotalHours(modules: ModuleAssessment[]): number {
  return modules.reduce((total, module) => total + module.estimatedHours, 0);
}
