import type { Before, Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { calledOf } from '#backend/files/who.ts';
import type { calls } from '#calls/list.ts';
import { isOverFor } from './cancel.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown, someone } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';

/** Names whoever has the next move of a step, until somebody sets its status. */
export function assignStep(
  now: Before,
  takes: TakesOf<'assign'>,
  all: Change,
): ReturnType<Changes<typeof calls.assign>> {
  const own = stepCalled(now, takes, 'assign');
  const { saved, key, history, title, stands } = own;
  const to = takes.user === null ? null : someone(now, takes.user);
  if (to && stands?.get(key)?.workflowProgress === 'done') throw isOverFor(`${saved.text.name}, ${title}`, 'Done');
  if ((history.named(key)?.by ?? null) === (to === null ? null : calledOf(to))) return shownStep(saved.id, key, false);
  const event = { what: 'assigned', ...signedIfKnown(now, takes), step: key, to } as const;
  addEvent(now, own, { event, id: undefined, fresh: [] }, all);
  return shownStep(saved.id, key, true);
}
