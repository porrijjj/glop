import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { hasStages } from '#backend/rules/work.ts';
import type { calls } from '#calls/list.ts';
import { addStaged } from './add-staged.ts';
import { addTask } from './add-task.ts';
import { addUser } from './add-user.ts';
import { addedBefore } from './added-before.ts';
import { NO_INSTRUCTIONS } from './user-text.ts';
import { shownRecord } from './shown.ts';

export const add: Changes<typeof calls.add> = (now, takes, all) => {
  const { id, type, name, userType, instructions } = takes;
  if (type !== 'user' && userType !== undefined) throw new Refused('Only users have a user type (person or agent)');
  if (instructions !== undefined && userType === undefined && type !== 'user') throw new Refused(NO_INSTRUCTIONS);
  const adds = () => {
    if (type === 'user') return addUser(now, takes, all);
    return hasStages(type) ? addStaged(now, takes, all) : addTask(now, takes, all);
  };
  return shownRecord(addedBefore(now, id, type, name) ?? adds());
};
