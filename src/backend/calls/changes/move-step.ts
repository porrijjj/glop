import type { Before, Changes, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { byHand } from '#backend/rules/staged.ts';
import type { calls } from '#calls/list.ts';
import { movedTo } from './judged-by.ts';
import { choose } from './choose.ts';
import { shownStep } from './shown-step.ts';
import { stepCalled } from './step-called.ts';
import { addEvent } from './step-event.ts';
import { refuseLost, refuseUndone } from './undone.ts';

/** Moves a step of a stage that nobody approves. All others follow from their files and reviews. */
export function moveStep(now: Before, takes: TakesOf<'move'>, all: Change): ReturnType<Changes<typeof calls.move>> {
  const own = stepCalled(now, takes, 'move');
  const { saved, key, step } = own;
  const { id: to, name } = choose(byHand, takes.status, 'a status of a stage');
  // Other files, also those of an earlier stage, need somebody to say again that it is done
  const isFinished = step.finished !== undefined && step.finished.revision === own.today?.revisions.get(key);
  if (step.moved === to && (to !== 'done' || isFinished)) {
    refuseLost(own, takes, name);
    return shownStep(saved.id, key, false);
  }
  const event = movedTo(now, takes, own, to);
  const after = addEvent(now, own, { event, id: undefined, fresh: [] }, all);
  if (to === 'done') refuseUndone(own, after);
  return shownStep(saved.id, key, true);
}
