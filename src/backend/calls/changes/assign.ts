import { goesThroughStages } from '#backend/files/read.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { assignStep } from './assign-step.ts';
import { assignTask } from './assign-task.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';

export const assign: Changes<typeof calls.assign> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  if (goesThroughStages(saved)) return assignStep(now, takes, all);
  if ((takes.stage ?? takes.part) !== undefined)
    throw new Refused(`${saved.text.name} has no stages. Omit stage and part`);
  assignTask(now, saved, takes, all);
  return shownRecord(saved.id);
};
