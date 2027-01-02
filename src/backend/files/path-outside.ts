/** The path of a file that a record lists and that lies outside of the project. */
import { dirname, join } from 'node:path';
import { outsideFile } from '#backend/rules/files.ts';
import { worktreeAround } from './around.ts';
import type { Change } from './change.ts';
import { WITH_OUTSIDE } from './edition.ts';
import { placeOf, refuseUnlisted } from './file-at.ts';
import { needEdition } from './need-edition.ts';
import { isInCopy } from './on-computer.ts';
import type { SavedStaged } from './read.ts';
import { NotSaved } from './write.ts';

/** Whether it lies in a worktree or another copy of the project, where it is the same file as one in the project. */
const isCopy = (saved: SavedStaged, file: string, root: string) =>
  isInCopy(saved.place, file) || worktreeAround(dirname(file), root) !== undefined;

/** One that stays where it is, outside of the project. */
export function pathOutside(saved: SavedStaged, called: string, all: Change): string {
  const place = placeOf(all, called);
  const file = all.outside.full(place);
  if (!outsideFile(place) || (file !== undefined && isCopy(saved, file, all.root))) {
    const own = join(all.root, saved.folder ?? '').replaceAll('\\', '/');
    throw new NotSaved(`${called} is outside ${own}. Move it into that folder first`);
  }
  refuseUnlisted(all, place);
  needEdition(all, WITH_OUTSIDE);
  return place;
}
