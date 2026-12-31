/** Refuses a status while something is missing that a reviewer has to see, or has to have seen. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Known } from '#backend/files/asked-for.ts';
import { lacking } from '#backend/files/needed.ts';
import { attachedTo } from '#backend/rules/files.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { refuseOtherContent } from './read-again.ts';
import { placesOf, refuseLost } from './relied-on.ts';
import type { Moved } from './given-now.ts';
import type { StepHere } from './step-called.ts';

/** Whatever a file needs to show all that is in it has to be attached too. */
function refuseWithoutOthers(now: Now, { step, saved }: StepHere, { real }: Known): void {
  const lacks = lacking(now.types, real, placesOf(saved.folder, attachedTo(step)));
  if (lacks.length > 0) throw new Refused(lacks.join('\n'));
}

/** `event` is what would be saved. */
export function refuseNotWhole(now: Now, own: StepHere, found: StepWorkflow, event: Moved, known: Known): void {
  const { to, required } = event;
  if (to === 'in review') refuseWithoutOthers(now, own, known);
  if (to === 'done') refuseLost(own, found);
  // Last, since it takes long with large files
  if (required && (required.review || required.validations.length > 0)) refuseOtherContent(own, found, known);
}
