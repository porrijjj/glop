/** What the page says about a step besides its workflow progress: what its review and each of its files come to. */
import { currentReport } from './revision.ts';
import type { Outcome, Validation } from './shapes.ts';
import type { WorkflowProgress, StepWorkflow } from './steps.ts';
import { outcomeOf, resultsFor, worst } from './validations.ts';

/** What the review found about the files as they are now, in the same words as a validation. */
export function reviewOutcome({ step, revision }: StepWorkflow): 'pass' | 'fail' | undefined {
  const review = currentReport(step, revision)?.review;
  return review && (review.verdict === 'approved' ? 'pass' : 'fail');
}

/** What one validation found about the files as they are now. */
export const validationOutcome = (validation: Validation, { step, revision }: StepWorkflow): Outcome | undefined =>
  currentReport(step, revision) && outcomeOf(validation, resultsFor([validation], step));

/** The worst that was found about one file, or none while nothing found still counts. */
export const fileOutcome = (
  validations: readonly Validation[],
  { step, revision }: StepWorkflow,
  file: string,
): Outcome | undefined =>
  currentReport(step, revision) &&
  worst(resultsFor(validations, step).filter((result) => result.file === undefined || result.file === file));

/**
 * The workflow progress of one file. Nobody approves a single file, but one that failed stands apart from the others. Those only wait
 * for the review, unless something failed about all of them or the reviewer asked for changes without naming a file.
 */
export function fileProgress(
  validations: readonly Validation[],
  { step, revision, workflowProgress }: StepWorkflow,
  file: string,
): WorkflowProgress {
  const failed = currentReport(step, revision)
    ? resultsFor(validations, step).filter((result) => result.outcome === 'fail')
    : [];
  if (failed.some((result) => result.file === file)) return 'needs changes';
  const isOnlyOthers = failed.length > 0 && failed.every((result) => result.file !== undefined);
  return workflowProgress === 'needs changes' && isOnlyOthers ? 'in review' : workflowProgress;
}
