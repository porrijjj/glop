/** Sets the status of a step. Nothing else ever does. */
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { shownWithNext } from './next.ts';
import { setBy } from './set-by.ts';
import { standingAt } from './standing-at.ts';
import { statusCalled, statusNamed } from './status-called.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';
import { refuseUnset } from './unset.ts';
import { refuseLost, refuseWithoutOthers } from './whole-files.ts';

export function moveStep(now: Before, takes: TakesOf<'move'>, all: Change): ReturnType<typeof shownWithNext> {
  const own = stepCalled(now, takes, 'move');
  const { step } = own;
  const named = statusNamed(own, takes);
  const setting = statusCalled(own, named, standingAt(now, own, step, named.to), takes);
  if (!setting) return shownWithNext(now, own, undefined, takes, all);
  const { found, to } = setting;
  const { event, setter, evidence } = setBy(now, own, setting, takes, all);
  refuseUnset(own, setting, setter, takes.revision);
  if (to === 'in review') refuseWithoutOthers(now, own, all.known);
  if (to === 'done') refuseLost(own, found);
  const after = addEvent(now, own, { event, id: takes.id, fresh: evidence }, all);
  return shownWithNext(now, own, after, takes, all);
}
