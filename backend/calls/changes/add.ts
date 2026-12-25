import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { addAsset } from './add-asset.ts';
import { addTask } from './add-task.ts';
import { shownRecord } from './shown.ts';

/** The ID of what is there already, because somebody sent it twice. */
export function addedBefore({ items }: Now, id: string | undefined, type: string, name: string): string | undefined {
  if (id === undefined) return undefined;
  const before = items.named(id);
  const gone = items.deleted(id);
  if (gone !== undefined) throw new Refused(`${gone} had the ID ${id} and was deleted, so use another`);
  if (before && (before.type !== type || before.name !== name))
    throw new Refused(`${before.name} already has the ID ${id}`);
  return before?.id;
}

export const add: Changes<typeof calls.add> = (now, takes, all) => {
  const { id, type, name } = takes;
  const isAsset = type === 'asset';
  return shownRecord(
    addedBefore(now, id, type, name) ?? (isAsset ? addAsset(now, takes, all) : addTask(now, { ...takes, type }, all)),
  );
};
