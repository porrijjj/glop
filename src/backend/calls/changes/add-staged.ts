/** Adds a record that goes through the stages its type says. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { homeFor } from '#backend/files/home.ts';
import { madeOf, WORK } from '#backend/files/places.ts';
import { sentence } from '#backend/rules/type-names.ts';
import { addWith } from './new-staged.ts';
import { type Found, stagedTypeCalled, usableType } from './staged-type.ts';

type New = Omit<Parameters<typeof addWith>[2], 'folder'> & { readonly takes: Pick<TakesOf<'add'>, 'folder'> };

/** Saves one with its files in a folder of the project, or beside what it says when its type has none. Gives its ID. */
export function keepWith(now: Before, found: Found, { takes, ...begins }: New, all: Change): string {
  const { folder } = takes;
  const home = folder === undefined ? undefined : homeFor(all, folder, (work) => now.items.deleted(work) !== undefined);
  const { id, place } = addWith(now, found, { ...begins, takes, folder: home }, all);
  if (home === undefined) all.keep(madeOf(place), id);
  else all.own(home, id);
  return id;
}

/** An asset has files in a folder of the project, and a type of an extension that says what it goes through. Gives its ID. */
export function addAsset(now: Before, takes: TakesOf<'add'>, all: Change): string {
  const { name, assetType, folder } = takes;
  refuseHeld(takes, 'assets');
  if (assetType === undefined) throw new Refused(`Choose an asset type for ${name}`, 'assetType');
  if (folder === undefined) throw new Refused(`Specify a folder for ${name}`, 'folder');
  return keepWith(now, stagedTypeCalled(now, assetType), { takes }, all);
}

function refuseHeld({ status, assets }: TakesOf<'add'>, many: string): void {
  if ((status ?? assets) !== undefined)
    throw new Refused(`${sentence(many)} cannot hold assets or have a manual status`);
}

/** A record of a type that an extension brings has its files beside what it says. Gives its ID. */
export function addStaged(now: Before, found: Found, takes: TakesOf<'add'>, all: Change): string {
  const { many } = found.type;
  refuseHeld(takes, many);
  if ((takes.assetType ?? takes.folder) !== undefined)
    throw new Refused(`Only assets can have an asset type or folder. Files for ${many} go in ${madeOf(`${WORK}/…`)}`);
  return keepWith(now, usableType(found), { takes }, all);
}
