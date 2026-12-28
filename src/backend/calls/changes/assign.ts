import { goesThroughStages } from '#backend/files/read.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import type { calls } from '#calls/list.ts';
import { assignStep } from './assign-step.ts';
import { changeable } from './changeable.ts';
import { shownRecord } from './shown.ts';
import { signedIfKnown } from './signed.ts';
import { valuesWith } from './values-text.ts';

export const assign: Changes<typeof calls.assign> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  if (goesThroughStages(saved)) return assignStep(now, takes, all);
  if ((takes.stage ?? takes.part) !== undefined)
    throw new Refused(`${saved.text.name} is not an asset. Omit stage and part`);
  const { sets } = valuesWith(now, saved, [['assignee', takes.user]], saved);
  for (const set of sets) all.happened(saved.place, { ...set, ...signedIfKnown(now, takes) });
  return shownRecord(saved.id);
};
