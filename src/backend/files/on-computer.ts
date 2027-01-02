/** Files of this computer by where they are on it, for what nobody has to ask the storage of a project about. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isInside } from './inside.ts';
import { reachable } from './pieces.ts';
import { LONGEST, notDownloaded, pointerIn } from './pointer.ts';
import { realPath } from './real-path.ts';
import { NotSaved } from './write.ts';

const foundAt = (file: string) => statSync(file, { throwIfNoEntry: false });
const isFile = (file: string) => foundAt(file)?.isFile() === true;

/** Whether a folder has a file. One behind a link that leads out of it counts as not there. */
export const hasFile = (folder: string, place: string): boolean =>
  isFile(join(folder, place)) && isInside(folder, place);

/** Refuses one that isn't there, and one that nobody can copy into a project. */
export function refuseMissing(file: string): void {
  if (!isFile(file)) throw new NotSaved(`File not found: ${file}`);
  refuseKept(file);
}

/** Refuses what Git or Glopper keeps in its own folder. */
export function refuseKept(file: string): void {
  const why = reachable.safeParse(realPath(file).replaceAll('\\', '/')).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${file}: ${why}`);
}

/** For a tool, which can make nothing of a pointer. `files` are full paths by what somebody calls them, and one can be no file. */
export function refusePointers(files: ReadonlyMap<string, string>): void {
  for (const [called, file] of files)
    if (existsSync(file) && isPointer(file)) throw new NotSaved(notDownloaded(called));
}

function isPointer(file: string): boolean {
  const found = foundAt(file);
  return found?.isFile() === true && found.size <= LONGEST && pointerIn(readFileSync(file)) !== undefined;
}

/** Whether a file is in a copy of the project that has the record too. */
export function isInCopy(record: string, file: string): boolean {
  const folder = dirname(file);
  return folder !== file && (existsSync(join(folder, record)) || isInCopy(record, folder));
}
