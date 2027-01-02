/** Every saved file of a project of a test, sorted by what it is about. */
import { join, resolve } from 'node:path';
import type { Known } from './asked-for.ts';
import { newId } from './ids.ts';
import { contentOf, fingerprint, isThere, lookAtOnce, namesIn, textsIn } from './sample-files.ts';
import { type Files, type Outline, outline } from './look.ts';

export interface Project {
  readonly files: Files;
  readonly found: Outline;
}

export function lookAt(root: string): Project {
  const { files: places, shut } = lookAtOnce(root);
  const files = { places, shut, ...textsIn(root) };
  return { files, found: outline(files) };
}

/** Reads while everybody else waits, which only a test may. */
export const knownAt = (root: string): Known => ({
  content: (place) => (isThere(join(root, place)) ? contentOf(join(root, place)) : { code: 'ENOENT' }),
  names: (folder) => (isThere(join(root, folder)) ? namesIn(join(root, folder)) : []),
  below: () => ({ code: 'ENOENT' }),
  found: (folder) => lookAtOnce(root, [folder]),
  spot: () => ({ isThere: false, other: undefined, isLink: false, isListed: true }),
  place: (place) => place,
  print: (file) => ({ sha256: fingerprint(resolve(root, file)) }),
  real: (place) => join(root, place),
  id: newId,
});
