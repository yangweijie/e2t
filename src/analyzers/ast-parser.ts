import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import * as fs from 'fs/promises';
import * as path from 'path';
import { ElectronAPIUsage, ElectronAPIMethod, ElectronAPICategory } from '../core/types';

const ELECTRON_API_MAP: Record<string, ElectronAPIMethod> = {
  'ipcMain.handle': {
    module: 'electron',
    method: 'ipcMain.handle',
    category: 'ipc',
    parameters: ['channel', 'listener'],
    returnType: 'void',
    description: 'Handle IPC messages from renderer'
  },
  'ipcMain.on': {
    module: 'electron',
    method: 'ipcMain.on',
    category: 'ipc',
    parameters: ['channel', 'listener'],
    returnType: 'void',
    description: 'Listen for IPC messages from renderer'
  },
  'ipcRenderer.invoke': {
    module: 'electron',
    method: 'ipcRenderer.invoke',
    category: 'ipc',
    parameters: ['channel', '...args'],
    returnType: 'Promise',
    description: 'Invoke IPC handler in main process'
  },
  'ipcRenderer.send': {
    module: 'electron',
    method: 'ipcRenderer.send',
    category: 'ipc',
    parameters: ['channel', '...args'],
    returnType: 'void',
    description: 'Send IPC message to main process'
  },
  'BrowserWindow': {
    module: 'electron',
    method: 'BrowserWindow',
    category: 'window',
    parameters: ['options'],
    returnType: 'BrowserWindow',
    description: 'Create a browser window'
  },
  'app.getPath': {
    module: 'electron',
    method: 'app.getPath',
    category: 'app',
    parameters: ['name'],
    returnType: 'string',
    description: 'Get a path by name'
  },
  'app.quit': {
    module: 'electron',
    method: 'app.quit',
    category: 'app',
    parameters: [],
    returnType: 'void',
    description: 'Quit the application'
  },
  'dialog.showOpenDialog': {
    module: 'electron',
    method: 'dialog.showOpenDialog',
    category: 'dialog',
    parameters: ['options'],
    returnType: 'Promise',
    description: 'Show open file dialog'
  },
  'dialog.showSaveDialog': {
    module: 'electron',
    method: 'dialog.showSaveDialog',
    category: 'dialog',
    parameters: ['options'],
    returnType: 'Promise',
    description: 'Show save file dialog'
  },
  'Tray': {
    module: 'electron',
    method: 'Tray',
    category: 'tray',
    parameters: ['imagePath'],
    returnType: 'Tray',
    description: 'Create a tray icon'
  },
  'Notification': {
    module: 'electron',
    method: 'Notification',
    category: 'notification',
    parameters: ['options'],
    returnType: 'Notification',
    description: 'Create a notification'
  },
  'shell.openExternal': {
    module: 'electron',
    method: 'shell.openExternal',
    category: 'shell',
    parameters: ['url'],
    returnType: 'Promise',
    description: 'Open URL in external browser'
  },
  'clipboard.readText': {
    module: 'electron',
    method: 'clipboard.readText',
    category: 'clipboard',
    parameters: [],
    returnType: 'string',
    description: 'Read text from clipboard'
  },
  'clipboard.writeText': {
    module: 'electron',
    method: 'clipboard.writeText',
    category: 'clipboard',
    parameters: ['text'],
    returnType: 'void',
    description: 'Write text to clipboard'
  },
  'globalShortcut.register': {
    module: 'electron',
    method: 'globalShortcut.register',
    category: 'shortcut',
    parameters: ['accelerator', 'callback'],
    returnType: 'boolean',
    description: 'Register a global shortcut'
  },
  'Menu': {
    module: 'electron',
    method: 'Menu',
    category: 'menu',
    parameters: [],
    returnType: 'Menu',
    description: 'Create a menu'
  },
  'Menu.buildFromTemplate': {
    module: 'electron',
    method: 'Menu.buildFromTemplate',
    category: 'menu',
    parameters: ['template'],
    returnType: 'Menu',
    description: 'Build menu from template'
  }
};

export async function parseFile(filePath: string): Promise<ElectronAPIUsage[]> {
  const content = await fs.readFile(filePath, 'utf-8');
  const ast = parser.parse(content, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx', 'decorators-legacy']
  });

  const usages: ElectronAPIUsage[] = [];
  const lines = content.split('\n');

  traverse(ast, {
    CallExpression(path) {
      const node = path.node;
      let apiName = '';

      if (t.isMemberExpression(node.callee)) {
        const object = node.callee.object;
        const property = node.callee.property;

        if (t.isIdentifier(object) && t.isIdentifier(property)) {
          apiName = `${object.name}.${property.name}`;
        } else if (t.isMemberExpression(object)) {
          const innerObject = object.object;
          const innerProperty = object.property;
          if (t.isIdentifier(innerObject) && t.isIdentifier(innerProperty) && t.isIdentifier(property)) {
            apiName = `${innerObject.name}.${innerProperty.name}.${property.name}`;
          }
        }
      } else if (t.isIdentifier(node.callee)) {
        apiName = node.callee.name;
      }

      const api = ELECTRON_API_MAP[apiName];
      if (api) {
        const loc = node.loc;
        if (loc) {
          const line = loc.start.line;
          const column = loc.start.column;
          const codeSnippet = lines[line - 1]?.trim() || '';

          usages.push({
            file: filePath,
            line,
            column,
            api,
            codeSnippet,
            context: detectContext(filePath)
          });
        }
      }
    }
  });

  return usages;
}

function detectContext(filePath: string): 'main' | 'renderer' | 'preload' {
  const normalizedPath = filePath.toLowerCase();
  if (normalizedPath.includes('preload') || normalizedPath.includes('bridge')) {
    return 'preload';
  }
  if (normalizedPath.includes('renderer') || normalizedPath.includes('app.') || normalizedPath.includes('index.')) {
    return 'renderer';
  }
  return 'main';
}

export async function parseProject(projectDir: string): Promise<ElectronAPIUsage[]> {
  const allUsages: ElectronAPIUsage[] = [];
  
  const files = await findJavaScriptFiles(projectDir);
  
  for (const file of files) {
    try {
      const usages = await parseFile(file);
      allUsages.push(...usages);
    } catch (error) {
      console.warn(`Warning: Failed to parse ${file}: ${error}`);
    }
  }
  
  return allUsages;
}

async function findJavaScriptFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', 'build', '.git'].includes(entry.name)) {
        const subFiles = await findJavaScriptFiles(fullPath);
        files.push(...subFiles);
      }
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'].includes(ext)) {
        files.push(fullPath);
      }
    }
  }
  
  return files;
}
