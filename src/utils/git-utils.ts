import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export async function isGitRepository(dir: string): Promise<boolean> {
  try {
    await execAsync('git rev-parse --git-dir', { cwd: dir });
    return true;
  } catch {
    return false;
  }
}

export async function createBackupBranch(dir: string): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const branchName = `e2t-backup-${timestamp}`;
  
  try {
    await execAsync(`git checkout -b ${branchName}`, { cwd: dir });
    return branchName;
  } catch (error) {
    throw new Error(`Failed to create backup branch: ${error}`);
  }
}

export async function getCurrentBranch(dir: string): Promise<string> {
  try {
    const { stdout } = await execAsync('git rev-parse --abbrev-ref HEAD', { cwd: dir });
    return stdout.trim();
  } catch (error) {
    throw new Error(`Failed to get current branch: ${error}`);
  }
}

export async function commitChanges(dir: string, message: string): Promise<void> {
  try {
    await execAsync('git add .', { cwd: dir });
    await execAsync(`git commit -m "${message}"`, { cwd: dir });
  } catch (error) {
    throw new Error(`Failed to commit changes: ${error}`);
  }
}

export async function getDiff(dir: string): Promise<string> {
  try {
    const { stdout } = await execAsync('git diff', { cwd: dir });
    return stdout;
  } catch (error) {
    throw new Error(`Failed to get diff: ${error}`);
  }
}

export async function getStatus(dir: string): Promise<string> {
  try {
    const { stdout } = await execAsync('git status --short', { cwd: dir });
    return stdout;
  } catch (error) {
    throw new Error(`Failed to get status: ${error}`);
  }
}

export async function branchExists(dir: string, branchName: string): Promise<boolean> {
  try {
    await execAsync(`git rev-parse --verify ${branchName}`, { cwd: dir });
    return true;
  } catch {
    return false;
  }
}

export async function deleteBranch(dir: string, branchName: string): Promise<void> {
  try {
    await execAsync(`git branch -D ${branchName}`, { cwd: dir });
  } catch (error) {
    throw new Error(`Failed to delete branch: ${error}`);
  }
}
