export type ElectronAPICategory = 
  | 'ipc'
  | 'window'
  | 'app'
  | 'dialog'
  | 'menu'
  | 'tray'
  | 'notification'
  | 'shell'
  | 'clipboard'
  | 'updater'
  | 'shortcut'
  | 'screen'
  | 'net'
  | 'native-image'
  | 'web-contents'
  | 'protocol'
  | 'power-monitor'
  | 'session'
  | 'native-addon'
  | 'other';

export interface ElectronAPIMethod {
  module: string;
  method: string;
  category: ElectronAPICategory;
  parameters: string[];
  returnType: string;
  description: string;
}

export interface ElectronAPIUsage {
  file: string;
  line: number;
  column: number;
  api: ElectronAPIMethod;
  codeSnippet: string;
  context: 'main' | 'renderer' | 'preload';
}

export interface TauriCommand {
  name: string;
  parameters: { name: string; type: string }[];
  returnType: string;
  description: string;
  plugin?: string;
}

export interface TauriPlugin {
  name: string;
  version: string;
  cargoDependency: string;
  npmPackage?: string;
  configKey?: string;
}

export type MigrationDifficulty = 'easy' | 'medium' | 'hard' | 'impossible';

export type ConversionType = 'automatic' | 'semi-automatic' | 'manual' | 'unsupported';

export interface APIMapping {
  electron: {
    module: string;
    method: string;
    category: ElectronAPICategory;
  };
  tauri: {
    command?: string;
    plugin?: string;
    config?: string;
    rustCode?: string;
  };
  conversionType: ConversionType;
  difficulty: MigrationDifficulty;
  notes?: string;
  example?: {
    before: string;
    after: string;
  };
}

export interface ProjectStructure {
  rootDir: string;
  mainProcessFiles: string[];
  rendererProcessFiles: string[];
  preloadScripts: string[];
  configFiles: string[];
  testFiles: string[];
  totalFiles: number;
  totalLines: number;
}

export interface DependencyAnalysis {
  totalDependencies: number;
  electronDependencies: string[];
  nodeDependencies: string[];
  replacementMap: Record<string, {
    replacement: string;
    available: boolean;
    notes?: string;
  }>;
}

export interface ModuleAssessment {
  module: string;
  file: string;
  difficulty: MigrationDifficulty;
  apiUsages: ElectronAPIUsage[];
  estimatedHours: number;
  blockers: string[];
  recommendations: string[];
}

export interface MigrationAssessment {
  projectName: string;
  projectStructure: ProjectStructure;
  dependencies: DependencyAnalysis;
  modules: ModuleAssessment[];
  overallDifficulty: MigrationDifficulty;
  estimatedTotalHours: number;
  riskFactors: string[];
  recommendations: string[];
}

export interface FileConversionResult {
  originalFile: string;
  convertedFile?: string;
  status: 'converted' | 'partial' | 'skipped' | 'failed';
  changes: ConversionChange[];
  warnings: string[];
  errors: string[];
}

export interface ConversionChange {
  type: 'added' | 'modified' | 'removed';
  file: string;
  line: number;
  description: string;
  originalCode?: string;
  convertedCode?: string;
  conversionType: ConversionType;
}

export interface ConversionResult {
  projectName: string;
  tauriProjectDir: string;
  fileResults: FileConversionResult[];
  totalChanges: number;
  automaticChanges: number;
  manualChanges: number;
  skippedChanges: number;
  errors: string[];
}

export interface BuildVerification {
  success: boolean;
  cargoBuild: boolean;
  tauriBuild: boolean;
  errors: string[];
  warnings: string[];
}

export interface FeatureCoverage {
  totalAPIs: number;
  coveredAPIs: number;
  coveragePercentage: number;
  uncoveredAPIs: string[];
  partiallyCoveredAPIs: string[];
}

export interface PerformanceComparison {
  bundleSize: {
    electron: number;
    tauri: number;
    reduction: number;
  };
  startupTime: {
    electron: number;
    tauri: number;
    improvement: number;
  };
  memoryUsage: {
    electron: number;
    tauri: number;
    reduction: number;
  };
}

export interface FidelityReport {
  projectName: string;
  buildVerification: BuildVerification;
  featureCoverage: FeatureCoverage;
  performanceComparison?: PerformanceComparison;
  manualItems: { file: string; description: string; priority: 'high' | 'medium' | 'low' }[];
  riskAssessment: string[];
  overallScore: number;
}

export interface AnalyzeOptions {
  output?: string;
  format?: 'markdown' | 'html' | 'json';
  verbose?: boolean;
}

export interface ConvertOptions {
  module?: string[];
  incremental?: boolean;
  skipBackup?: boolean;
  dryRun?: boolean;
}

export interface VerifyOptions {
  skipBuild?: boolean;
  skipPerformance?: boolean;
  output?: string;
}

export interface TauriProjectContext {
  projectName: string;
  appId: string;
  windowTitle: string;
  windowWidth: number;
  windowHeight: number;
  frontendDistDir: string;
  devServerUrl: string;
  commands: TauriCommand[];
  plugins: TauriPlugin[];
}
