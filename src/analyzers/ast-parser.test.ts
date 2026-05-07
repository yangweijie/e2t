import { describe, it, expect } from 'vitest';
import { parseFile } from '../analyzers/ast-parser';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('AST Parser', () => {
  it('should parse ipcMain.handle calls', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'e2t-test-'));
    const testFile = path.join(tempDir, 'main.js');
    
    await fs.writeFile(testFile, `
      const { ipcMain } = require('electron');
      
      ipcMain.handle('get-data', async (event, arg) => {
        return await fetchData(arg);
      });
    `);
    
    const usages = await parseFile(testFile);
    
    expect(usages.length).toBe(1);
    expect(usages[0].api.method).toBe('ipcMain.handle');
    expect(usages[0].context).toBe('main');
    
    await fs.rm(tempDir, { recursive: true });
  });

  it('should parse ipcRenderer.invoke calls', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'e2t-test-'));
    const testFile = path.join(tempDir, 'renderer.js');
    
    await fs.writeFile(testFile, `
      const { ipcRenderer } = require('electron');
      
      async function getData() {
        const result = await ipcRenderer.invoke('get-data', 'arg1');
        return result;
      }
    `);
    
    const usages = await parseFile(testFile);
    
    expect(usages.length).toBe(1);
    expect(usages[0].api.method).toBe('ipcRenderer.invoke');
    expect(usages[0].context).toBe('renderer');
    
    await fs.rm(tempDir, { recursive: true });
  });

  it('should parse multiple Electron APIs', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'e2t-test-'));
    const testFile = path.join(tempDir, 'app.js');
    
    await fs.writeFile(testFile, `
      const { ipcMain, BrowserWindow, dialog, Notification } = require('electron');
      
      ipcMain.handle('open-file', async () => {
        const result = await dialog.showOpenDialog({ properties: ['openFile'] });
        return result;
      });
      
      const win = new BrowserWindow({ width: 800, height: 600 });
      
      new Notification({ title: 'Test', body: 'Hello' }).show();
    `);
    
    const usages = await parseFile(testFile);
    
    expect(usages.length).toBe(3);
    expect(usages.some(u => u.api.method === 'ipcMain.handle')).toBe(true);
    expect(usages.some(u => u.api.method === 'dialog.showOpenDialog')).toBe(true);
    expect(usages.some(u => u.api.method === 'BrowserWindow')).toBe(true);
    expect(usages.some(u => u.api.method === 'Notification')).toBe(true);
    
    await fs.rm(tempDir, { recursive: true });
  });
});
