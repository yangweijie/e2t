import * as parser from '@babel/parser';
import traverse from '@babel/traverse';
import * as t from '@babel/types';
import * as fs from 'fs/promises';
import { TauriCommand, ConversionChange } from '../core/types';

export async function convertIPCCode(
  content: string,
  filePath: string
): Promise<{ converted: string; commands: TauriCommand[]; changes: ConversionChange[] }> {
  const ast = parser.parse(content, {
    sourceType: 'module',
    plugins: ['typescript', 'jsx']
  });

  const commands: TauriCommand[] = [];
  const changes: ConversionChange[] = [];
  let converted = content;

  traverse(ast, {
    CallExpression(path) {
      const node = path.node;
      
      if (isIPCMainHandle(node)) {
        const channelName = getChannelName(node.arguments[0]);
        if (channelName) {
          const command = createTauriCommand(channelName, node);
          commands.push(command);
          
          changes.push({
            type: 'modified',
            file: filePath,
            line: node.loc?.start.line || 0,
            description: `Convert ipcMain.handle('${channelName}') to Tauri command`,
            originalCode: content.substring(node.start || 0, node.end || 0),
            convertedCode: generateTauriCommandCode(command),
            conversionType: 'automatic'
          });
        }
      }
      
      if (isIPCRendererInvoke(node)) {
        const channelName = getChannelName(node.arguments[0]);
        if (channelName) {
          changes.push({
            type: 'modified',
            file: filePath,
            line: node.loc?.start.line || 0,
            description: `Convert ipcRenderer.invoke('${channelName}') to Tauri invoke`,
            originalCode: content.substring(node.start || 0, node.end || 0),
            convertedCode: generateInvokeCode(channelName, node),
            conversionType: 'automatic'
          });
        }
      }
    }
  });

  return { converted, commands, changes };
}

function isIPCMainHandle(node: t.CallExpression): boolean {
  return (
    t.isMemberExpression(node.callee) &&
    t.isIdentifier(node.callee.object, { name: 'ipcMain' }) &&
    t.isIdentifier(node.callee.property, { name: 'handle' })
  );
}

function isIPCRendererInvoke(node: t.CallExpression): boolean {
  return (
    t.isMemberExpression(node.callee) &&
    t.isIdentifier(node.callee.object, { name: 'ipcRenderer' }) &&
    t.isIdentifier(node.callee.property, { name: 'invoke' })
  );
}

function getChannelName(arg: t.Node): string | null {
  if (t.isStringLiteral(arg)) {
    return arg.value;
  }
  return null;
}

function createTauriCommand(channelName: string, node: t.CallExpression): TauriCommand {
  const params = extractParameters(node);
  
  return {
    name: channelNameToCommandName(channelName),
    parameters: params,
    returnType: 'Result<String, String>',
    description: `Converted from ipcMain.handle('${channelName}')`
  };
}

function extractParameters(node: t.CallExpression): { name: string; type: string }[] {
  const params: { name: string; type: string }[] = [];
  
  if (node.arguments.length > 1 && t.isArrowFunctionExpression(node.arguments[1])) {
    const handler = node.arguments[1];
    handler.params.forEach((param, index) => {
      if (t.isIdentifier(param)) {
        params.push({
          name: param.name,
          type: 'String'
        });
      }
    });
  }
  
  return params;
}

function channelNameToCommandName(channelName: string): string {
  return channelName
    .replace(/[^a-zA-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .toLowerCase();
}

function generateTauriCommandCode(command: TauriCommand): string {
  const params = command.parameters.map(p => `${p.name}: ${p.type}`).join(', ');
  
  return `#[tauri::command]
async fn ${command.name}(${params}) -> ${command.returnType} {
    // TODO: Implement command logic
    Ok("success".to_string())
}`;
}

function generateInvokeCode(channelName: string, node: t.CallExpression): string {
  const commandName = channelNameToCommandName(channelName);
  const args = node.arguments.slice(1);
  
  if (args.length === 0) {
    return `await invoke('${commandName}')`;
  }
  
  const argStrings = args.map(arg => {
    if (t.isStringLiteral(arg)) return arg.value;
    if (t.isNumericLiteral(arg)) return arg.value.toString();
    if (t.isIdentifier(arg)) return arg.name;
    return '/* complex expression */';
  });
  
  return `await invoke('${commandName}', { ${argStrings.join(', ')} })`;
}
