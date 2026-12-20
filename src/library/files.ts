import { newId } from '../utils/id';
import { loadFolder, loadFolders, saveFolder } from './db';
import type { Candidate } from './importer';
import { isAudioFile, readAudioDetails } from './tags';

// The File System Access API is still missing from TypeScript's DOM types.
declare global {
  interface Window {
    showDirectoryPicker?: (options?: { mode?: 'read' }) => Promise<FileSystemDirectoryHandle>;
  }
  interface FileSystemHandle {
    queryPermission(options: { mode: 'read' }): Promise<PermissionState>;
    requestPermission(options: { mode: 'read' }): Promise<PermissionState>;
  }
}

/** Desktop Chrome and Edge can play a folder in place. Other browsers have to copy. */
export const canLinkFolders = 'showDirectoryPicker' in window;

async function* walk(
  folder: FileSystemDirectoryHandle,
  prefix = '',
): AsyncGenerator<{ path: string; handle: FileSystemFileHandle }> {
  for await (const entry of folder.values()) {
    const path = prefix + entry.name;
    if (entry.kind === 'directory') yield* walk(entry as FileSystemDirectoryHandle, `${path}/`);
    else if (isAudioFile(entry.name)) yield { path, handle: entry as FileSystemFileHandle };
  }
}

async function rememberFolder(handle: FileSystemDirectoryHandle): Promise<string> {
  for (const [id, known] of await loadFolders()) {
    if (await known.isSameEntry(handle)) return id;
  }
  const id = newId();
  await saveFolder(id, handle);
  return id;
}

/** Lets the user pick a folder and lists its songs. Resolves to null if they cancel. */
export async function pickFolder(): Promise<Candidate[] | null> {
  let root: FileSystemDirectoryHandle;
  try {
    root = await window.showDirectoryPicker!({ mode: 'read' });
  } catch (error) {
    if ((error as DOMException).name === 'AbortError') return null;
    throw error;
  }
  return listFolder(root);
}

export async function listFolder(root: FileSystemDirectoryHandle): Promise<Candidate[]> {
  const folderId = await rememberFolder(root);
  const found: Candidate[] = [];
  for await (const { path, handle } of walk(root)) {
    const { name, size } = await handle.getFile();
    found.push({
      source: { kind: 'folder', folderId, path },
      name,
      size,
      path: [root.name, ...path.split('/').slice(0, -1)].join('/'),
      read: () => handle.getFile(),
      describe: async () => readAudioDetails(await handle.getFile()),
    });
  }
  return found;
}

/** Opens a song inside a linked folder, asking for access again after a browser restart. */
export async function openFolderFile(folderId: string, path: string): Promise<File> {
  let folder = await loadFolder(folderId);
  if (!folder) throw new Error('Siren no longer has this folder. Add it again.');
  const access = { mode: 'read' } as const;
  if (
    (await folder.queryPermission(access)) !== 'granted' &&
    (await folder.requestPermission(access)) !== 'granted'
  ) {
    throw new Error(`Siren needs access to "${folder.name}" to play this song.`);
  }
  const parts = path.split('/');
  const name = parts.pop()!;
  for (const part of parts) folder = await folder.getDirectoryHandle(part);
  return (await folder.getFileHandle(name)).getFile();
}

/** Songs from a plain file input. The browser gives no lasting access, so these get copied. */
export function pickedFiles(files: Iterable<File>): Candidate[] {
  return Array.from(files)
    .filter((file) => isAudioFile(file.name, file.type))
    .map(
      (file): Candidate => ({
        source: { kind: 'copy' },
        name: file.name,
        size: file.size,
        path: file.webkitRelativePath.split('/').slice(0, -1).join('/') || 'Added files',
        read: async () => file,
        describe: () => readAudioDetails(file),
      }),
    );
}
