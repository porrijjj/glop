/** Sets the status of a step. Nothing else ever does. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { setBy } from './set-by.ts';
import { shownStep } from './shown-step.ts';
import { standingAt } from './staged-here.ts';
import { statusCalled } from './status-called.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';
import { refuseUnset } from './unset.ts';
import { refuseLost, refuseWithoutOthers } from './whole-files.ts';

export function moveStep(now: Before, takes: TakesOf<'move'>, all: Change): ReturnType<typeof shownStep> {
  const own = stepCalled(now, takes, 'move');
  const { saved, key, step } = own;
  const setting = statusCalled(own, standingAt(now, own, step), takes);
  if (!setting) return shownStep(saved.id, key, false);
  const { found, to } = setting;
  const { event, setter, evidence } = setBy(now, own, setting, takes, all);
  refuseUnset(own, setting, setter, takes.revision);
  if (to === 'in review') refuseWithoutOthers(now, own, all.root);
  if (to === 'done') refuseLost(own, found);
  addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  return shownStep(saved.id, key, true);
}
