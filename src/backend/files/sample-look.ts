/** Every saved file of a project of a test, sorted by what it is about. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { lookAtOnce, onDisk } from '#backend/storage/disk/at-once.ts';
import type { Known } from './asked-for.ts';
import { newId } from './ids.ts';
import { fingerprint } from './read-on-computer.ts';
import { type Files, type Outline, outline } from './look.ts';

export { fingerprint } from './read-on-computer.ts';

export interface Project {
  readonly files: Files;
  readonly found: Outline;
}

export function lookAt(root: string): Project {
  const files = onDisk(root);
  return { files, found: outline(files) };
}

/** Reads while everybody else waits, which only a test may. */
export const knownAt = (root: string): Known => ({
  content: (place) => (existsSync(join(root, place)) ? readFileSync(join(root, place)) : { code: 'ENOENT' }),
  names: (folder) => (existsSync(join(root, folder)) ? readdirSync(join(root, folder)) : []),
  found: (folder) => lookAtOnce(root, [folder]),
  spot: () => ({ isThere: false, other: undefined, isLink: false, isListed: true }),
  place: (place) => place,
  print: (file) => ({ sha256: fingerprint(resolve(root, file)), isPointer: false }),
  real: (place) => join(root, place),
  id: newId,
});
