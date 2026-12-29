/** What a reviewer said with Done about a tool that didn't let a validation pass. It is a part of that Done and never a result. */
import { isSame } from './given.ts';
import type { StepWorkflow } from './step.ts';

/**
 * Why a validation was overridden, as long as that counts: for this Done, these files, and what the tool had said by then. So
 * whatever it says later is there to see again.
 */
export function overrideOf({ step, since, wrong, results }: StepWorkflow, validation: string): string | undefined {
  const { status } = step;
  if (status?.to !== 'done' || wrong.length > 0 || !isSame(since)) return undefined;
  const isSeen = results.every((one) => one.validation !== validation || status.results?.includes(one.id) === true);
  return isSeen ? status.overridden?.[validation] : undefined;
}
