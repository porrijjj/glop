/**
 * What reads a disk while everything else in this program waits. It is for the folder of an installed extension, which is always
 * on this computer, and for tests. Nothing may use it for a project.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Files } from '#backend/files/look.ts';
import { lookAtOnce } from './walk.ts';

export { lookAtOnce } from './walk.ts';

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});

/** The files as they are now. */
export function onDisk(root: string): Files {
  const { files, shut } = lookAtOnce(root);
  return { places: files, shut, ...textsIn(root) };
}
