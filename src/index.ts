export * from './core/types';
export { parseFile, parseProject } from './analyzers/ast-parser';
export { analyzeDependencies, analyzeProjectStructure } from './analyzers/api-detector';
export { assessModuleRisk, calculateOverallDifficulty, calculateTotalHours } from './analyzers/risk-assessor';
export { generateMarkdownReport, generateHtmlReport, generateJsonReport } from './reporters/report-generator';
export { generateTauriProject, createDefaultContext } from './converters/structure-generator';
export { convertIPCCode } from './converters/ipc-converter';
export { replaceDependencies, updateCargoDependencies, replaceImports } from './converters/dep-replacer';
export { verifyBuild, analyzeFeatureCoverage, generateFidelityReport } from './verifiers/verifier';
export { ensureDir, fileExists, readFile, writeFile, readJson, writeJson, findFiles, copyFile, copyDir } from './utils/file-utils';
export { isGitRepository, createBackupBranch, getCurrentBranch, commitChanges, getDiff, getStatus } from './utils/git-utils';

export { program } from './cli/index';
