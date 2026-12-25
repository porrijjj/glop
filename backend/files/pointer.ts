/** What lies in place of a file that Git LFS hasn't downloaded: a few lines that say which file belongs there. */
import { readFileSync, statSync } from 'node:fs';

export interface Pointer {
  /** The fingerprint of the file itself, which is the same that glop saves. */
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
  `${place} isn't downloaded from Git LFS yet, so run git lfs pull first`;

/** None for any other content. */
export function pointerIn(content: Buffer): Pointer | undefined {
  if (content.length > MOST) return undefined;
  const { sha256, bytes } = SAYS.exec(content.toString('latin1'))?.groups ?? {};
  return sha256 === undefined ? undefined : { sha256, bytes: Number(bytes) };
}

/** None for any other file, and when there is none. */
export function pointerAt(file: string): Pointer | undefined {
  const { size = Infinity } = statSync(file, { throwIfNoEntry: false }) ?? {};
  return size > MOST ? undefined : pointerIn(readFileSync(file));
}
