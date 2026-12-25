/** Finds file types. Each is a folder, whose name is its ID, so no list names them. */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileType, type FileType } from '#backend/files/file-type.ts';

export function findFileTypes(folder: string): Promise<FileType[]> {
  const ids = readdirSync(folder).filter((id) => existsSync(join(folder, id, 'backend.ts')));
  return Promise.all(
    ids.map(async (id) => readFileType(id, await import(pathToFileURL(join(folder, id, 'backend.ts')).href))),
  );
}

/** Those that glop brings. */
export const OWN = join(import.meta.dirname, '../../types');
