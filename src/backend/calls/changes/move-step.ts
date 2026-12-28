import type { Before, Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { byHand } from '#backend/rules/staged.ts';
import type { calls } from '#calls/list.ts';
import { choose } from './choose.ts';
import { shownStep } from './shown-step.ts';
import { signedIfKnown } from './signed.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';
import { refuseUndone } from './undone.ts';

/** Moves a step of a stage that nobody approves. All others follow from their files and reviews. */
export function moveStep(now: Before, takes: TakesOf<'move'>, all: Change): ReturnType<Changes<typeof calls.move>> {
  const own = stepCalled(now, takes, 'move');
  const { saved, key, step } = own;
  const { id: to } = choose(byHand, takes.status, 'a status of a stage');
  // Other files need somebody to say again that it is done
  if (step.moved === to && (to !== 'done' || step.finished)) return shownStep(saved.id, key, false);
  const handIn = own.history.judged(key)?.names.hand_in;
  const about = { step: key, to, ...(handIn !== undefined && { hand_in: handIn }) };
  const event = { what: 'moved', ...signedIfKnown(now, takes), ...about } as const;
  const after = addEvent(now, own, { event, id: undefined, fresh: [] }, all);
  if (to === 'done') refuseUndone(own, after);
  return shownStep(saved.id, key, true);
}
