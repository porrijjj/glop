/** Where the step stands that somebody goes on with. */
import type { Now } from '#backend/cache/now.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { ALWAYS, type StatusOfStep } from '#backend/rules/progress.ts';
import type { Step } from '#backend/rules/shapes.ts';
import { standingAlone, workflowOf } from '#backend/rules/steps.ts';
import { notFit } from './checked.ts';
import type { StagedHere } from './staged-here.ts';

/**
 * Where a step stands, also an optional one that begins only now. Refuses while something is wrong with the record, unless
 * `to` is a status that somebody can always set.
 */
export function standingAt({ setup }: Now, own: StagedHere, step: Step, to?: StatusOfStep) {
  const { stands, type, work, saved, ever } = own;
  if (!stands && to !== undefined && ALWAYS.includes(to)) return standingAlone(type, work, setup.users, step);
  if (!stands) throw notFit(own, (why) => `Correct this first in ${saved.text.name}: ${why}`);
  const key = keyOf(step);
  const begun = () => workflowOf(type, { ...work, steps: [...work.steps, step] }, setup.users, ever.paths);
  const found = stands.get(key) ?? begun().get(key);
  if (!found) throw new Error(`${key} stands nowhere`);
  return found;
}
