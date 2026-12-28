/** What keeps a step from being moved. */
import { Refused } from '#backend/cache/refused.ts';
import { choicesNeeded } from '#backend/rules/notes.ts';
import { standing } from '#backend/rules/steps.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { checkStaged } from './checked.ts';
import { type StepHere, waitingFor } from './step-called.ts';
import { refuseLostNote } from './with-note.ts';

/** One that is there already isn't moved, so what somebody says about it has to be the same. */
export function refuseLost({ saved, key, title }: StepHere, takes: TakesOf<'move'>, status: string): void {
  const moves = saved.events.filter((event) => event.what === 'moved');
  refuseLostNote(takes, moves.findLast(({ step }) => step === key)?.note, title, status);
}

/** Once it is known where it would then stand: somebody would only believe that it is done while it still stands somewhere else. */
export function refuseUndone(own: StepHere, { now, work }: ReturnType<typeof checkStaged>): void {
  const found = now?.steps.get(own.key);
  if (!found) return;
  if (found.waiting.length > 0) throw new Refused(waitingFor(own, own.step, found.waiting));
  // Moved again, one that is done already stays as it is
  const isDone = own.stands?.get(own.key)?.workflowProgress === 'done';
  const needed = choicesNeeded(isDone ? found : standing(own.type, work, found, true));
  if (needed.length > 0) throw new Refused(`Cannot move ${own.title} to Done: ${needed.join(', ')}`);
}
