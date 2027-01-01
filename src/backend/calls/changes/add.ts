import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { addFiner } from './add-finer.ts';
import { addStaged } from './add-staged.ts';
import { addByHand } from './add-by-hand.ts';
import { addUser } from './add-user.ts';
import { addedBefore } from './added-before.ts';
import { typeCalled } from './type-called.ts';
import { refuseOfUser } from './user-text.ts';
import { shownRecord } from './shown.ts';

export const add: Changes<typeof calls.add> = (now, takes, all) => {
  const { id, name } = takes;
  const { id: type, found, above } = typeCalled(now, takes.type);
  if (type !== 'user') refuseOfUser(takes);
  const adds = () => {
    if (type === 'user') return addUser(now, takes, all);
    if (above) return addFiner(now, above, takes, all);
    return found ? addStaged(now, found, takes, all) : addByHand(now, type, takes, all);
  };
  return shownRecord(addedBefore(now, id, type, name) ?? adds());
};
