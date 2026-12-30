import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { homeBeside, nameFor } from '#backend/files/home.ts';
import { hasFolder } from '#backend/rules/work.ts';
import { madeOf, WORK } from '#backend/files/places.ts';
import type { StagedHere } from './staged-here.ts';

/** What a fork is called. That of an asset has its files in a new folder of the project, and goes by the name of that. */
export function nameOfFork({ saved, type }: StagedHere, { called, folder }: TakesOf<'fork'>): string {
  if (hasFolder(saved.type)) {
    if (folder === undefined) throw new Refused('Specify a folder for the fork', 'folder');
    return called ?? nameFor(folder);
  }
  if (folder !== undefined)
    throw new Refused(`Only assets can have a folder. Files for ${type.many} go in ${madeOf(`${WORK}/…`)}`);
  if (called === undefined) throw new Refused('Specify a name for the fork', 'called');
  return called;
}

/** Its new folder. None when its files are beside what it says. */
export const folderOfFork = (all: Change, { saved }: StagedHere, { folder }: TakesOf<'fork'>): string | undefined =>
  folder === undefined ? undefined : homeBeside(all, folder, saved.folder);
