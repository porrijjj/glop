/** Adds a record that goes through the stages its type says. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { homeFor } from '#backend/files/home.ts';
import { madeOf } from '#backend/files/places.ts';
import { sentence } from '#backend/rules/type-names.ts';
import { addWith } from './new-staged.ts';
import { refusePlace } from './place-of-files.ts';
import { type Found, usableType } from './staged-type.ts';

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

/** Its own stages say where it stands. */
export function refuseHeld({ status, work }: TakesOf<'add'>, many: string): void {
  if ((status ?? work) !== undefined)
    throw new Refused(`${sentence(many)} cannot hold other work or have a manual status`);
}

/** A record of a type that an extension brings has its files beside what it says, unless that wants a folder for them. Gives its ID. */
export function addStaged(now: Before, found: Found, takes: TakesOf<'add'>, all: Change): string {
  refuseHeld(takes, found.type.many);
  refusePlace(takes, { ...found.type, id: found.type.record.type });
  return keepWith(now, usableType(found), { takes }, all);
}
