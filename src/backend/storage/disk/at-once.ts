/**
 * What reads a disk while everything else in this program waits. It is for the folder of an installed extension, which is always
 * on this computer, and for tests. Nothing may use it for a project.
 */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { type Files, Gathering, type Whole } from '#backend/files/look.ts';
import { asked } from '#backend/files/shut.ts';
import { rowsIn, Walk } from './walk.ts';

/** Every file of Glopper in these folders, while everything else in this program waits. */
export function lookAtOnce(root: string, from: readonly string[] = ['']): Whole {
  const walk = new Walk(root);
  const all = new Gathering();
  for (let folders = from; folders.length > 0;)
    folders = folders.flatMap((folder) => walk.take(folder, rowsIn(join(root, folder))));
  for (const place of walk.others())
    walk.mark(
      place,
      asked(() => statSync(join(root, place))),
    );
  all.add(walk.found());
  return all.whole;
}

export const textsIn = (root: string): Pick<Files, 'text'> => ({
  text: (place) => readFileSync(join(root, place), 'utf8'),
});

/** The files as they are now. */
export function onDisk(root: string): Files {
  const { files, shut } = lookAtOnce(root);
  return { places: files, shut, ...textsIn(root) };
}
