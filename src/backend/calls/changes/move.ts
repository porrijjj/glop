import { Refused } from '#backend/cache/refused.ts';
import type { Changes } from '#backend/calls/does.ts';
import { goesThroughStages } from '#backend/files/read.ts';
import { isCalled } from '#backend/rules/names.ts';
import type { calls } from '#calls/list.ts';
import { CANCELED } from './cancel.ts';
import { changeable } from './changeable.ts';
import { moveStep } from './move-step.ts';
import { moveWhole } from './move-whole.ts';
import { movedBefore } from './moved-before.ts';

export const move: Changes<typeof calls.move> = (now, takes, all) => {
  const { saved } = changeable(now, takes.name);
  const before = movedBefore(saved, takes.id);
  if (before) return before;
  const isStep = (takes.stage ?? takes.part) !== undefined;
  // Only the whole record can be canceled, and only one of its steps can have any other status
  if (goesThroughStages(saved) && (isStep || !isCalled(takes.status, CANCELED))) return moveStep(now, takes, all);
  if (isStep) throw new Refused(`${saved.text.name} has no stages. Omit stage and part`);
  return moveWhole(now, saved, takes, all);
};
