import { statSync } from 'node:fs';
import { join } from 'node:path';
import { path as listable } from './pieces.ts';
import { NotSaved } from './write.ts';

export const isFile = (file: string) => statSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** Where a file is on this computer. Refuses one that isn't there, and one of Git. */
export function fileAt(root: string, place: string): string {
  const file = join(root, place);
  const why = listable.safeParse(place).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  if (!isFile(file)) throw new NotSaved(`There is no file ${place}`);
  return file;
}
