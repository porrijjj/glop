/** Which steps somebody can go on with after another one. */
import { planOf, withMissing } from './plan.ts';
import { turnOf } from './progress.ts';
import type { StagedType, StagedWork } from './shapes.ts';
import type { StepWorkflow } from './step.ts';

/**
 * The step itself, or those right after it once nothing is left to do there. Without a step these are all that somebody can go
 * on with.
 */
export function nextSteps(
  type: StagedType,
  work: StagedWork,
  steps: ReadonlyMap<string, StepWorkflow>,
  key?: string,
): string[] {
  const open = Array.from(steps).flatMap(([one, found]) => (turnOf(found) ? one : []));
  if (key === undefined) return open;
  if (open.includes(key)) return [key];
  const { waits } = planOf(type, withMissing(type, work));
  return open.filter((one) => waits.get(one)?.includes(key) === true);
}
