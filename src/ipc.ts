import { invoke } from '@tauri-apps/api/core';
import type { FileEntry, LinkMeta, Project, VaultIndex } from './types';

export async function selectVault(): Promise<string> {
  return invoke<string>('select_vault');
}

export async function listProjects(vaultPath: string): Promise<VaultIndex> {
  return invoke<VaultIndex>('list_projects', { vaultPath });
}

export async function createProject(vaultPath: string, name: string): Promise<Project> {
  return invoke<Project>('create_project', { vaultPath, name });
}

export async function renameProject(vaultPath: string, oldName: string, newName: string): Promise<Project> {
  return invoke<Project>('rename_project', { vaultPath, oldName, newName });
}

export async function deleteProject(vaultPath: string, name: string): Promise<void> {
  return invoke<void>('delete_project', { vaultPath, name });
}

export async function readReadme(vaultPath: string, projectName: string): Promise<string> {
  return invoke<string>('read_readme', { vaultPath, projectName });
}

export async function writeReadme(vaultPath: string, projectName: string, content: string): Promise<void> {
  return invoke<void>('write_readme', { vaultPath, projectName, content });
}

export async function getFileList(vaultPath: string, projectName: string): Promise<FileEntry[]> {
  return invoke<FileEntry[]>('get_file_list', { vaultPath, projectName });
}

export async function deleteFile(vaultPath: string, projectName: string, filename: string): Promise<void> {
  return invoke<void>('delete_file', { vaultPath, projectName, filename });
}

export async function copyFilesToProject(vaultPath: string, projectName: string, sourcePaths: string[]): Promise<string[]> {
  return invoke<string[]>('copy_files_to_project', { vaultPath, projectName, sourcePaths });
}

export async function copyFileToClipboard(vaultPath: string, projectName: string, filename: string): Promise<void> {
  return invoke<void>('copy_file_to_clipboard', { vaultPath, projectName, filename });
}

export async function openInFinder(path: string): Promise<void> {
  return invoke<void>('open_in_finder', { path });
}

export async function subscribeWatcher(vaultPath: string): Promise<void> {
  return invoke<void>('subscribe_watcher', { vaultPath });
}

export async function fetchLinkMeta(url: string): Promise<LinkMeta> {
  return invoke<LinkMeta>('fetch_link_meta', { url });
}
