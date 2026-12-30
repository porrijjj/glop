/** What lies in place of a file that Git LFS hasn't downloaded: a few lines that say which file belongs there. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { NotSaved } from './write.ts';

export interface Pointer {
  /** The fingerprint of the file itself, which is the same that Glopper saves. */
  readonly sha256: string;
  /** How large the file itself is. */
  readonly bytes: number;
}

/** Git LFS never writes a longer one. */
const MOST = 1024;
const SAYS =
  /^version https:\/\/git-lfs\.github\.com\/spec\/v1\r?\noid sha256:(?<sha256>[0-9a-f]{64})\r?\nsize (?<bytes>\d+)\r?\n?$/u;

/** Why nobody can use the file at this place yet. */
export const notDownloaded = (place: string): string =>
  `${place} has not been downloaded from Git LFS yet. Run git lfs pull first`;

/** None for any other content. */
export function pointerIn(content: Buffer): Pointer | undefined {
  if (content.length > MOST) return undefined;
  const { sha256, bytes } = SAYS.exec(content.toString('latin1'))?.groups ?? {};
  return sha256 === undefined ? undefined : { sha256, bytes: Number(bytes) };
}

/** None for any other file, and when there is none. */
export function pointerAt(file: string): Pointer | undefined {
  const found = statSync(file, { throwIfNoEntry: false });
  return found?.isFile() === true && found.size <= MOST ? pointerIn(readFileSync(file)) : undefined;
}

/** For a tool, which can make nothing of a pointer. `files` are full paths by what somebody calls them, and one can be no file. */
export function refusePointers(files: ReadonlyMap<string, string>): void {
  for (const [called, file] of files)
    if (existsSync(file) && pointerAt(file) !== undefined) throw new NotSaved(notDownloaded(called));
}
