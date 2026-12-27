/** What lies in place of a file that Git LFS hasn't downloaded: a few lines that say which file belongs there. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { NotSaved } from './write.ts';

export interface Pointer {
  /** The fingerprint of the file itself, which is the same that glopper saves. */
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

/** For a tool, which can make nothing of a pointer. Whatever else somebody typed is only for the tool to understand. */
export function refusePointers(typed: readonly string[], folder: string): void {
  const files = typed.map((one) => ({ one, file: resolve(folder, one) }));
  const waiting = files.find(({ file }) => existsSync(file) && pointerAt(file) !== undefined);
  if (waiting) throw new NotSaved(notDownloaded(waiting.one));
}
