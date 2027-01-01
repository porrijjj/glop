/** Where the files of a new record go. */
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { nameFor } from '#backend/files/home.ts';
import { madeOf, WORK } from '#backend/files/places.ts';
import type { StagedType } from '#backend/rules/shapes.ts';
import { sentence } from '#backend/rules/type-names.ts';
import type { Above } from '#backend/rules/types-of-extensions.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';

/** For a record that has its files beside what it says. */
function refuseFolder(many: string, folder: string | undefined): void {
  if (folder !== undefined)
    throw new Refused(`${sentence(many)} cannot have a folder. Files for ${many} go in ${madeOf(`${WORK}/…`)}`);
}

/** Refuses what a record of this type can't have, and one without the folder that it needs. */
export function refusePlace(
  { name, assetType, folder }: TakesOf<'add'>,
  { id, many, files }: Pick<Above, 'id' | 'many' | 'files'>,
): void {
  if (isWhole(id) && assetType !== undefined) throw new Refused(`${sentence(many)} cannot have an asset type`);
  if (files === undefined) refuseFolder(many, folder);
  else if (folder === undefined) throw new Refused(`Specify a folder for ${name}`, 'folder');
}

/** What a new fork is called. One with its files in a folder of the project goes by the name of that. */
export function nameOfFork(
  { files, many }: Pick<StagedType, 'files' | 'many'>,
  { called, folder }: Pick<TakesOf<'fork'>, 'called' | 'folder'>,
): string {
  if (files !== undefined) {
    if (folder === undefined) throw new Refused('Specify a folder for the new record', 'folder');
    return called ?? nameFor(folder);
  }
  refuseFolder(many, folder);
  if (called === undefined) throw new Refused('Specify a name for the new record', 'called');
  return called;
}
