import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import type { calls } from '#calls/list.ts';
import { changeable } from './changeable.ts';
import { moveStaged } from './move-staged.ts';
import { moveStep } from './move-step.ts';
import { moveTask, NO_REASON } from './move-task.ts';
import { shownRecord } from './shown.ts';

export const move: Changes<typeof calls.move> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  const isStep = (takes.stage ?? takes.part) !== undefined;
  if (isStep && takes.why !== undefined) throw new Refused(NO_REASON);
  if (goesThroughStages(saved)) {
    if (isStep) return moveStep(now, takes, all);
    moveStaged(now, saved, takes, all);
  } else {
    if (isStep) throw new Refused(`${saved.text.name} has no stages. Omit stage and part`);
    moveTask(now, saved, takes, all);
  }
  return shownRecord(saved.id);
};
