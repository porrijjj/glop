import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { refuseArchived } from './archived.ts';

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
