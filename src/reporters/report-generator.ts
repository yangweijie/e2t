import { MigrationAssessment, ModuleAssessment, DependencyAnalysis } from '../core/types';

export function generateMarkdownReport(assessment: MigrationAssessment): string {
  const lines: string[] = [];
  
  lines.push(`# Migration Assessment Report: ${assessment.projectName}`);
  lines.push('');
  lines.push(`**Generated:** ${new Date().toISOString()}`);
  lines.push(`**Overall Difficulty:** ${getDifficultyEmoji(assessment.overallDifficulty)} ${assessment.overallDifficulty.toUpperCase()}`);
  lines.push(`**Estimated Total Hours:** ${assessment.estimatedTotalHours} hours`);
  lines.push('');
  
  lines.push('## Executive Summary');
  lines.push('');
  lines.push(`This Electron project has been analyzed for migration to Tauri. The migration is assessed as **${assessment.overallDifficulty}** with an estimated effort of **${assessment.estimatedTotalHours} hours**.`);
  lines.push('');
  
  if (assessment.riskFactors.length > 0) {
    lines.push('### Key Risk Factors');
    lines.push('');
    for (const risk of assessment.riskFactors) {
      lines.push(`- ⚠️ ${risk}`);
    }
    lines.push('');
  }
  
  lines.push('## Project Structure');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Total Files | ${assessment.projectStructure.totalFiles} |`);
  lines.push(`| Total Lines | ${assessment.projectStructure.totalLines.toLocaleString()} |`);
  lines.push(`| Main Process Files | ${assessment.projectStructure.mainProcessFiles.length} |`);
  lines.push(`| Renderer Files | ${assessment.projectStructure.rendererProcessFiles.length} |`);
  lines.push(`| Preload Scripts | ${assessment.projectStructure.preloadScripts.length} |`);
  lines.push('');
  
  lines.push('## Dependencies Analysis');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Total Dependencies | ${assessment.dependencies.totalDependencies} |`);
  lines.push(`| Electron Dependencies | ${assessment.dependencies.electronDependencies.length} |`);
  lines.push('');
  
  if (assessment.dependencies.electronDependencies.length > 0) {
    lines.push('### Electron Dependencies');
    lines.push('');
    lines.push('| Package | Replacement | Available | Notes |');
    lines.push('|---------|-------------|-----------|-------|');
    
    for (const dep of assessment.dependencies.electronDependencies) {
      const info = assessment.dependencies.replacementMap[dep];
      if (info) {
        lines.push(`| ${dep} | ${info.replacement} | ${info.available ? '✅' : '❌'} | ${info.notes || ''} |`);
      }
    }
    lines.push('');
  }
  
  lines.push('## Module Assessments');
  lines.push('');
  
  const sortedModules = [...assessment.modules].sort((a, b) => {
    const difficultyOrder = { 'impossible': 0, 'hard': 1, 'medium': 2, 'easy': 3 };
    return difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty];
  });
  
  for (const module of sortedModules) {
    lines.push(`### ${getDifficultyEmoji(module.difficulty)} ${module.module}`);
    lines.push('');
    lines.push(`**File:** \`${module.file}\``);
    lines.push(`**Difficulty:** ${module.difficulty}`);
    lines.push(`**Estimated Hours:** ${module.estimatedHours}`);
    lines.push(`**API Usages:** ${module.apiUsages.length}`);
    lines.push('');
    
    if (module.blockers.length > 0) {
      lines.push('**Blockers:**');
      for (const blocker of module.blockers) {
        lines.push(`- 🚫 ${blocker}`);
      }
      lines.push('');
    }
    
    if (module.recommendations.length > 0) {
      lines.push('**Recommendations:**');
      for (const rec of module.recommendations) {
        lines.push(`- 💡 ${rec}`);
      }
      lines.push('');
    }
    
    if (module.apiUsages.length > 0) {
      lines.push('**API Usages:**');
      lines.push('');
      lines.push('| API | Line | Context |');
      lines.push('|-----|------|---------|');
      
      for (const usage of module.apiUsages.slice(0, 10)) {
        lines.push(`| ${usage.api.method} | ${usage.line} | ${usage.context} |`);
      }
      
      if (module.apiUsages.length > 10) {
        lines.push(`| ... and ${module.apiUsages.length - 10} more | | |`);
      }
      lines.push('');
    }
  }
  
  if (assessment.recommendations.length > 0) {
    lines.push('## Recommendations');
    lines.push('');
    for (const rec of assessment.recommendations) {
      lines.push(`- ${rec}`);
    }
    lines.push('');
  }
  
  lines.push('## Migration Strategy');
  lines.push('');
  lines.push('Based on the analysis, we recommend the following migration strategy:');
  lines.push('');
  lines.push('1. **Start with IPC Layer** - Convert all `ipcMain.handle` and `ipcRenderer.invoke` calls to Tauri commands');
  lines.push('2. **Migrate Simple APIs** - Convert dialog, notification, clipboard, and shell APIs');
  lines.push('3. **Handle Complex APIs** - Convert window management, tray, and menu APIs');
  lines.push('4. **Address Dependencies** - Replace Electron-specific npm packages with Tauri plugins');
  lines.push('5. **Test and Verify** - Run the verification suite to ensure functionality');
  lines.push('');
  
  return lines.join('\n');
}

function getDifficultyEmoji(difficulty: string): string {
  switch (difficulty) {
    case 'easy': return '🟢';
    case 'medium': return '🟡';
    case 'hard': return '🟠';
    case 'impossible': return '🔴';
    default: return '⚪';
  }
}

export function generateHtmlReport(assessment: MigrationAssessment): string {
  const markdown = generateMarkdownReport(assessment);
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Migration Assessment: ${assessment.projectName}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      line-height: 1.6;
      max-width: 1200px;
      margin: 0 auto;
      padding: 20px;
      color: #333;
    }
    table {
      border-collapse: collapse;
      width: 100%;
      margin: 1em 0;
    }
    th, td {
      border: 1px solid #ddd;
      padding: 8px 12px;
      text-align: left;
    }
    th {
      background-color: #f5f5f5;
    }
    h1, h2, h3 {
      color: #2c3e50;
    }
    code {
      background-color: #f4f4f4;
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'Monaco', 'Menlo', monospace;
    }
    pre {
      background-color: #f4f4f4;
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
    }
    blockquote {
      border-left: 4px solid #3498db;
      margin: 0;
      padding-left: 16px;
      color: #666;
    }
  </style>
</head>
<body>
  <div id="content"></div>
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script>
    document.getElementById('content').innerHTML = marked.parse(\`${markdown.replace(/`/g, '\\`')}\`);
  </script>
</body>
</html>`;
}

export function generateJsonReport(assessment: MigrationAssessment): string {
  return JSON.stringify(assessment, null, 2);
}
