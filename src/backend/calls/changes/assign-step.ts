import type { Before, Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { calledOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown, someone } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

/** Says who works on a step, until somebody else attaches files or sets it to In review. Who made its files stays. */
export function assignStep(
  now: Before,
  takes: TakesOf<'assign'>,
  all: Change,
): ReturnType<Changes<typeof calls.assign>> {
  const own = stepCalled(now, takes, 'assign');
  const { saved, key, history } = own;
  const to = takes.user === null ? null : someone(now, takes.user);
  if ((history.assignee(key)?.by ?? null) === (to === null ? null : calledOf(to)))
    return shownStep(saved.id, key, false);
  const event = { what: 'assigned', ...signedIfKnown(now, takes), step: key, to } as const;
  addEvent(now, own, { event, id: undefined, fresh: [] }, all);
  return shownStep(saved.id, key, true);
}
