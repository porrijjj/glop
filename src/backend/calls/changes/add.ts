import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { addAsset } from './add-asset.ts';
import { addTask } from './add-task.ts';
import { addUser } from './add-user.ts';
import { refuseArchived } from './archived.ts';
import { NO_INSTRUCTIONS } from './user-text.ts';
import { shownRecord } from './shown.ts';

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

export const add: Changes<typeof calls.add> = (now, takes, all) => {
  const { id, type, name, userType, instructions } = takes;
  if (type !== 'user' && userType !== undefined) throw new Refused('Only users have a user type (person or agent)');
  if (instructions !== undefined && userType === undefined && type !== 'user') throw new Refused(NO_INSTRUCTIONS);
  const adds = () => {
    if (type === 'user') return addUser(now, takes, all);
    return type === 'asset' ? addAsset(now, takes, all) : addTask(now, { ...takes, type }, all);
  };
  return shownRecord(addedBefore(now, id, type, name) ?? adds());
};
