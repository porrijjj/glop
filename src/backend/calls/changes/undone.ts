/** What keeps a step from being moved to done once it is known where it would then stand. */
import { Refused } from '#backend/cache/refused.ts';
import { choicesNeeded } from '#backend/rules/notes.ts';
import type { checkStaged } from './checked.ts';
import { type StepHere, waitingFor } from './step-called.ts';

/** Somebody would only believe that it is done while it still stands somewhere else. */
export function refuseUndone(own: StepHere, { now }: ReturnType<typeof checkStaged>): void {
  const found = now?.steps.get(own.key);
  if (!found || found.workflowProgress === 'done') return;
  if (found.waiting.length > 0) throw new Refused(waitingFor(own, own.step, found.waiting));
  throw new Refused(`Cannot move ${own.title} to Done: ${choicesNeeded(found).join(', ')}`);
}
