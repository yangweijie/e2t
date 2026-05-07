import * as fs from 'fs/promises';
import * as path from 'path';
import { TauriProjectContext, TauriCommand } from '../core/types';
import { ensureDir, writeFile } from '../utils/file-utils';

export async function generateTauriProject(
  projectDir: string,
  context: TauriProjectContext
): Promise<string> {
  const tauriDir = path.join(projectDir, 'src-tauri');
  await ensureDir(tauriDir);
  
  await generateCargoToml(tauriDir, context);
  await generateTauriConf(tauriDir, context);
  await generateMainRs(tauriDir, context);
  await generateLibRs(tauriDir, context);
  await generateBuildRs(tauriDir);
  
  return tauriDir;
}

async function generateCargoToml(tauriDir: string, context: TauriProjectContext): Promise<void> {
  const plugins = context.plugins.map(p => `${p.cargoDependency} = { version = "${p.version}" }`).join('\n');
  
  const content = `[package]
name = "${context.projectName}"
version = "0.1.0"
edition = "2021"

[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-shell = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
${plugins}

[build-dependencies]
tauri-build = { version = "2", features = [] }

[features]
default = ["custom-protocol"]
custom-protocol = ["tauri/custom-protocol"]
`;

  await writeFile(path.join(tauriDir, 'Cargo.toml'), content);
}

async function generateTauriConf(tauriDir: string, context: TauriProjectContext): Promise<void> {
  const config = {
    $schema: 'https://raw.githubusercontent.com/nicedoc/tauri/v2/core/tauri-config-schema/schema.json',
    productName: context.projectName,
    version: '0.1.0',
    identifier: context.appId,
    build: {
      frontendDist: context.frontendDistDir,
      devUrl: context.devServerUrl,
      beforeDevCommand: '',
      beforeBuildCommand: ''
    },
    app: {
      windows: [
        {
          title: context.windowTitle,
          width: context.windowWidth,
          height: context.windowHeight,
          resizable: true,
          fullscreen: false
        }
      ],
      security: {
        csp: null
      }
    },
    bundle: {
      active: true,
      targets: 'all',
      icon: [
        'icons/32x32.png',
        'icons/128x128.png',
        'icons/128x128@2x.png',
        'icons/icon.icns',
        'icons/icon.ico'
      ]
    }
  };

  await writeFile(path.join(tauriDir, 'tauri.conf.json'), JSON.stringify(config, null, 2));
}

async function generateMainRs(tauriDir: string, context: TauriProjectContext): Promise<void> {
  const commands = context.commands.map(c => `mod ${c.name};`).join('\n');
  const commandInvocations = context.commands.map(c => `${c.name}::${c.name}`).join(',\n        ');
  
  const content = `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

${commands}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
        ${commandInvocations}
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
`;

  await writeFile(path.join(tauriDir, 'src', 'main.rs'), content);
}

async function generateLibRs(tauriDir: string, context: TauriProjectContext): Promise<void> {
  const content = `use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            #[cfg(debug_assertions)]
            {
                let window = app.get_webview_window("main").unwrap();
                window.open_devtools();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
`;

  await writeFile(path.join(tauriDir, 'src', 'lib.rs'), content);
}

async function generateBuildRs(tauriDir: string): Promise<void> {
  const content = `fn main() {
    tauri_build::build()
}
`;

  await writeFile(path.join(tauriDir, 'build.rs'), content);
}

export function createDefaultContext(projectName: string): TauriProjectContext {
  return {
    projectName,
    appId: `com.example.${projectName}`,
    windowTitle: projectName,
    windowWidth: 800,
    windowHeight: 600,
    frontendDistDir: '../dist',
    devServerUrl: 'http://localhost:5173',
    commands: [],
    plugins: []
  };
}
