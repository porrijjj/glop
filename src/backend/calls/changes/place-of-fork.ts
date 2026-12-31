import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { nameFor } from '#backend/files/home.ts';
import { hasFolder } from '#backend/rules/work.ts';
import { madeOf, WORK } from '#backend/files/places.ts';
import type { StagedType } from '#backend/rules/shapes.ts';

/** What a new fork is called. An asset has its files in a folder of the project, and goes by the name of that. */
export function nameOfFork(
  { record, many }: Pick<StagedType, 'record' | 'many'>,
  { called, folder }: Pick<TakesOf<'fork'>, 'called' | 'folder'>,
): string {
  if (hasFolder(record.type)) {
    if (folder === undefined) throw new Refused('Specify a folder for the new record', 'folder');
    return called ?? nameFor(folder);
  }
  if (folder !== undefined)
    throw new Refused(`Only assets can have a folder. Files for ${many} go in ${madeOf(`${WORK}/…`)}`);
  if (called === undefined) throw new Refused('Specify a name for the new record', 'called');
  return called;
}
