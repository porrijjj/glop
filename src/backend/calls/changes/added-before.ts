import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { nameFor } from '#backend/files/home.ts';
import { hasType } from '#backend/rules/definitions.ts';
import { refuseArchived } from './archived.ts';
import { STAGED } from './changeable.ts';

/** The ID of what is there already, because somebody sent it twice. */
export function addedBefore(now: Now, id: string | undefined, type: string, name: string): string | undefined {
  if (id === undefined) return undefined;
  const { items, setup } = now;
  const before = items.named(id);
  const gone = items.deleted(id);
  if (gone !== undefined) throw new Refused(`ID ${id} belonged to deleted record ${gone} and cannot be reused`);
  if (setup.users.some((one) => one.archived === true && one.id === id)) refuseArchived(now, id);
  if (before && (before.type !== type || before.name !== name))
    throw new Refused(`${before.name} already has the ID ${id}`);
  return before?.id;
}

/** The same for a new record with stages, whose type nobody says again. */
export function stagedBefore(now: Now, id: string | undefined, name: string): string | undefined {
  const { type = '' } = now.items.named(id ?? '') ?? {};
  return addedBefore(now, id, hasType(STAGED, type) ? type : '', name);
}

/** The same for a fork, before anybody looks for the work that is from, since the fork itself can fit the name of that. */
export const forkedBefore = (now: Now, { id, called, folder }: TakesOf<'fork'>): string | undefined =>
  stagedBefore(now, id, called ?? (folder === undefined ? '' : nameFor(folder)));
