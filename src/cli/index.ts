import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import * as path from 'path';
import { parseProject } from '../analyzers/ast-parser';
import { analyzeDependencies, analyzeProjectStructure } from '../analyzers/api-detector';
import { assessModuleRisk, calculateOverallDifficulty, calculateTotalHours } from '../analyzers/risk-assessor';
import { generateMarkdownReport, generateHtmlReport, generateJsonReport } from '../reporters/report-generator';
import { generateTauriProject, createDefaultContext } from '../converters/structure-generator';
import { convertIPCCode } from '../converters/ipc-converter';
import { replaceDependencies, updateCargoDependencies } from '../converters/dep-replacer';
import { generateFidelityReport } from '../verifiers/verifier';
import { writeFile, ensureDir } from '../utils/file-utils';
import { createBackupBranch, isGitRepository } from '../utils/git-utils';
import { MigrationAssessment, ModuleAssessment, ConversionResult, FileConversionResult } from '../core/types';

const program = new Command();

program
  .name('e2t')
  .description('Electron to Tauri migration tool')
  .version('0.1.0');

program
  .command('analyze')
  .description('Analyze Electron project for migration feasibility')
  .argument('<project-dir>', 'Path to Electron project')
  .option('-o, --output <file>', 'Output file path')
  .option('-f, --format <format>', 'Output format (markdown, html, json)', 'markdown')
  .option('-v, --verbose', 'Verbose output')
  .action(async (projectDir: string, options: any) => {
    const spinner = ora('Analyzing Electron project...').start();
    
    try {
      const absolutePath = path.resolve(projectDir);
      
      spinner.text = 'Scanning project structure...';
      const structure = await analyzeProjectStructure(absolutePath);
      
      spinner.text = 'Analyzing dependencies...';
      const dependencies = await analyzeDependencies(absolutePath);
      
      spinner.text = 'Parsing source files...';
      const usages = await parseProject(absolutePath);
      
      spinner.text = 'Assessing migration risk...';
      const modules = await assessModules(absolutePath, usages, dependencies);
      
      const assessment: MigrationAssessment = {
        projectName: path.basename(absolutePath),
        projectStructure: structure,
        dependencies,
        modules,
        overallDifficulty: calculateOverallDifficulty(modules),
        estimatedTotalHours: calculateTotalHours(modules),
        riskFactors: identifyRiskFactors(modules, dependencies),
        recommendations: generateRecommendations(modules, dependencies)
      };
      
      spinner.text = 'Generating report...';
      const report = generateReport(assessment, options.format);
      
      const outputFile = options.output || `migration-assessment.${options.format === 'json' ? 'json' : 'md'}`;
      await writeFile(outputFile, report);
      
      spinner.succeed(chalk.green(`Analysis complete! Report saved to ${outputFile}`));
      
      printSummary(assessment);
    } catch (error: any) {
      spinner.fail(chalk.red(`Analysis failed: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('convert')
  .description('Convert Electron project to Tauri')
  .argument('<project-dir>', 'Path to Electron project')
  .option('--module <modules...>', 'Convert specific modules only')
  .option('--incremental', 'Incremental conversion')
  .option('--skip-backup', 'Skip creating backup branch')
  .option('--dry-run', 'Show changes without applying')
  .action(async (projectDir: string, options: any) => {
    const spinner = ora('Starting conversion...').start();
    
    try {
      const absolutePath = path.resolve(projectDir);
      
      if (!options.skipBackup) {
        spinner.text = 'Creating backup branch...';
        if (await isGitRepository(absolutePath)) {
          const branchName = await createBackupBranch(absolutePath);
          spinner.text = `Backup branch created: ${branchName}`;
        }
      }
      
      spinner.text = 'Analyzing project...';
      const usages = await parseProject(absolutePath);
      const dependencies = await analyzeDependencies(absolutePath);
      const structure = await analyzeProjectStructure(absolutePath);
      
      spinner.text = 'Generating Tauri project structure...';
      const context = createDefaultContext(path.basename(absolutePath));
      const tauriDir = await generateTauriProject(absolutePath, context);
      
      spinner.text = 'Converting IPC layer...';
      const conversionResults: FileConversionResult[] = [];
      
      for (const file of structure.mainProcessFiles) {
        const filePath = path.join(absolutePath, file);
        const content = await readFile(filePath);
        const { converted, commands, changes } = await convertIPCCode(content, file);
        
        conversionResults.push({
          originalFile: file,
          convertedFile: path.join(tauriDir, 'src', `${path.basename(file, path.extname(file))}.rs`),
          status: changes.length > 0 ? 'converted' : 'skipped',
          changes,
          warnings: [],
          errors: []
        });
      }
      
      spinner.text = 'Replacing dependencies...';
      const { changes: depChanges, newDependencies } = await replaceDependencies(absolutePath);
      await updateCargoDependencies(tauriDir, newDependencies);
      
      const result: ConversionResult = {
        projectName: path.basename(absolutePath),
        tauriProjectDir: tauriDir,
        fileResults: conversionResults,
        totalChanges: conversionResults.reduce((sum, r) => sum + r.changes.length, 0) + depChanges.length,
        automaticChanges: conversionResults.reduce((sum, r) => sum + r.changes.filter(c => c.conversionType === 'automatic').length, 0),
        manualChanges: conversionResults.reduce((sum, r) => sum + r.changes.filter(c => c.conversionType === 'manual').length, 0),
        skippedChanges: conversionResults.filter(r => r.status === 'skipped').length,
        errors: []
      };
      
      spinner.succeed(chalk.green('Conversion complete!'));
      printConversionSummary(result);
    } catch (error: any) {
      spinner.fail(chalk.red(`Conversion failed: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('verify')
  .description('Verify migration results')
  .argument('<project-dir>', 'Path to converted Tauri project')
  .option('--skip-build', 'Skip build verification')
  .option('--skip-performance', 'Skip performance comparison')
  .option('-o, --output <file>', 'Output report file')
  .action(async (projectDir: string, options: any) => {
    const spinner = ora('Verifying migration...').start();
    
    try {
      const absolutePath = path.resolve(projectDir);
      const tauriDir = path.join(absolutePath, 'src-tauri');
      
      spinner.text = 'Analyzing feature coverage...';
      const electronUsages = await parseProject(absolutePath);
      
      spinner.text = 'Generating fidelity report...';
      const report = await generateFidelityReport(
        path.basename(absolutePath),
        electronUsages,
        tauriDir
      );
      
      const outputFile = options.output || 'fidelity-report.json';
      await writeFile(outputFile, JSON.stringify(report, null, 2));
      
      spinner.succeed(chalk.green('Verification complete!'));
      printVerificationSummary(report);
    } catch (error: any) {
      spinner.fail(chalk.red(`Verification failed: ${error.message}`));
      process.exit(1);
    }
  });

async function readFile(filePath: string): Promise<string> {
  const fs = require('fs/promises');
  return fs.readFile(filePath, 'utf-8');
}

async function assessModules(
  projectDir: string,
  usages: any[],
  dependencies: any
): Promise<ModuleAssessment[]> {
  const modules: ModuleAssessment[] = [];
  const moduleMap = new Map<string, any[]>();
  
  for (const usage of usages) {
    const module = path.relative(projectDir, usage.file);
    if (!moduleMap.has(module)) {
      moduleMap.set(module, []);
    }
    moduleMap.get(module)!.push(usage);
  }
  
  for (const [module, moduleUsages] of moduleMap) {
    const assessment = assessModuleRisk(module, module, moduleUsages, dependencies);
    modules.push(assessment);
  }
  
  return modules;
}

function identifyRiskFactors(modules: ModuleAssessment[], dependencies: any): string[] {
  const risks: string[] = [];
  
  const impossibleModules = modules.filter(m => m.difficulty === 'impossible');
  if (impossibleModules.length > 0) {
    risks.push(`${impossibleModules.length} modules have impossible migration difficulty`);
  }
  
  const unavailableDeps = Object.entries(dependencies.replacementMap)
    .filter(([_, info]: [string, any]) => !info.available)
    .map(([dep, _]) => dep);
  
  if (unavailableDeps.length > 0) {
    risks.push(`${unavailableDeps.length} dependencies have no direct replacement`);
  }
  
  return risks;
}

function generateRecommendations(modules: ModuleAssessment[], dependencies: any): string[] {
  const recommendations: string[] = [];
  
  const ipcModules = modules.filter(m => m.apiUsages.some(u => u.api.category === 'ipc'));
  if (ipcModules.length > 0) {
    recommendations.push('Start with IPC layer conversion');
  }
  
  const easyModules = modules.filter(m => m.difficulty === 'easy');
  if (easyModules.length > 0) {
    recommendations.push(`Convert ${easyModules.length} easy modules first for quick wins`);
  }
  
  return recommendations;
}

function generateReport(assessment: MigrationAssessment, format: string): string {
  switch (format) {
    case 'html':
      return generateHtmlReport(assessment);
    case 'json':
      return generateJsonReport(assessment);
    default:
      return generateMarkdownReport(assessment);
  }
}

function printSummary(assessment: MigrationAssessment): void {
  console.log('\n' + chalk.bold('Migration Assessment Summary'));
  console.log('─'.repeat(50));
  console.log(`Project: ${assessment.projectName}`);
  console.log(`Overall Difficulty: ${getDifficultyColor(assessment.overallDifficulty)}`);
  console.log(`Estimated Hours: ${assessment.estimatedTotalHours}`);
  console.log(`Files: ${assessment.projectStructure.totalFiles}`);
  console.log(`Lines of Code: ${assessment.projectStructure.totalLines.toLocaleString()}`);
  console.log(`Electron Dependencies: ${assessment.dependencies.electronDependencies.length}`);
  
  if (assessment.riskFactors.length > 0) {
    console.log('\n' + chalk.yellow('Risk Factors:'));
    assessment.riskFactors.forEach(risk => console.log(`  ⚠️  ${risk}`));
  }
}

function printConversionSummary(result: ConversionResult): void {
  console.log('\n' + chalk.bold('Conversion Summary'));
  console.log('─'.repeat(50));
  console.log(`Project: ${result.projectName}`);
  console.log(`Tauri Directory: ${result.tauriProjectDir}`);
  console.log(`Total Changes: ${result.totalChanges}`);
  console.log(`Automatic: ${result.automaticChanges}`);
  console.log(`Manual: ${result.manualChanges}`);
  console.log(`Skipped: ${result.skippedChanges}`);
}

function printVerificationSummary(report: any): void {
  console.log('\n' + chalk.bold('Verification Summary'));
  console.log('─'.repeat(50));
  console.log(`Overall Score: ${report.overallScore}/100`);
  console.log(`Build: ${report.buildVerification.success ? '✅' : '❌'}`);
  console.log(`Coverage: ${report.featureCoverage.coveragePercentage.toFixed(1)}%`);
  
  if (report.riskAssessment.length > 0) {
    console.log('\n' + chalk.yellow('Risks:'));
    report.riskAssessment.forEach((risk: string) => console.log(`  ⚠️  ${risk}`));
  }
}

function getDifficultyColor(difficulty: string): string {
  switch (difficulty) {
    case 'easy': return chalk.green('EASY');
    case 'medium': return chalk.yellow('MEDIUM');
    case 'hard': return chalk.red('HARD');
    case 'impossible': return chalk.bgRed('IMPOSSIBLE');
    default: return difficulty;
  }
}

export { program };
