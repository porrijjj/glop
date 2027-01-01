import type { Changes } from '#backend/calls/does.ts';
import { stagedTypes } from '#backend/rules/work.ts';
import type { calls } from '#calls/list.ts';
import { addInFolder, addStaged } from './add-staged.ts';
import { addByHand } from './add-by-hand.ts';
import { addUser } from './add-user.ts';
import { addedBefore } from './added-before.ts';
import { typeCalled } from './staged-type.ts';
import { refuseOfUser } from './user-text.ts';
import { shownRecord } from './shown.ts';

export const add: Changes<typeof calls.add> = (now, takes, all) => {
  const { id, name } = takes;
  const found = typeCalled(now, takes.type);
  const type = typeof found === 'string' ? found : found.type.record.type;
  if (type !== 'user') refuseOfUser(takes);
  const adds = () => {
    if (type === 'user') return addUser(now, takes, all);
    if (typeof found !== 'string') return addStaged(now, found, takes, all);
    return stagedTypes.includes(type) ? addInFolder(now, takes, all) : addByHand(now, type, takes, all);
  };
  return shownRecord(addedBefore(now, id, type, name) ?? adds());
};
