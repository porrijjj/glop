/** Lists a file of the project with a record. */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { isAddress } from '#backend/rules/files.ts';
import type { Change } from './change.ts';
import { path as listable } from './pieces.ts';
import { filesOf } from './places.ts';
import type { SavedAsset, SavedTask } from './read.ts';
import { NotSaved } from './write.ts';

/** Where a file is on this computer. Refuses one that isn't there, and one of Git. */
function fileAt(root: string, place: string): string {
  const file = join(root, place);
  const why = listable.safeParse(place).error?.issues[0]?.message;
  if (why !== undefined) throw new NotSaved(`${place}: ${why}`);
  if (statSync(file, { throwIfNoEntry: false })?.isFile() !== true) throw new NotSaved(`There is no file ${place}`);
  return file;
}

/**
 * `place` is from the folder of the project, or an address. A task gets a copy of its own. The files of an asset stay in
 * its folder, so one from somewhere else is refused.
 */
export function listed(saved: SavedTask | SavedAsset, place: string, all: Change): { link: string } | { path: string } {
  if (isAddress(place)) return { link: place };
  const file = fileAt(all.root, place);
  if (!('parts' in saved)) return { path: all.copy(file, filesOf(saved.place)).slice(saved.place.length + 1) };
  const { folder, text } = saved;
  if (folder === undefined) throw new NotSaved(`Nobody knows where the files of ${text.name} are`);
  const start = folder === '' ? '' : `${folder}/`;
  if (!place.startsWith(start)) throw new NotSaved(`${place} is not in ${folder}, so put it there first`);
  return { path: place.slice(start.length) };
}
