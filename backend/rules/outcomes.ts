/** What the page says about a step besides its status: what its review and each of its files come to. */
import { currentReport } from './revision.ts';
import type { Outcome, Validation } from './shapes.ts';
import type { Progress, StepStatus } from './steps.ts';
import { outcomeOf, resultsFor, worst } from './validations.ts';

/** What the review found about the files as they are now, in the same words as a validation. */
export function reviewOutcome({ step, revision }: StepStatus): Outcome | undefined {
  const review = currentReport(step, revision)?.review;
  return review && (review.verdict === 'approved' ? 'pass' : 'fail');
}

/** What one validation found about the files as they are now. */
export const validationOutcome = (validation: Validation, { step, revision }: StepStatus): Outcome | undefined =>
  currentReport(step, revision) && outcomeOf(validation, resultsFor([validation], step));

/** The worst that was found about one file, or none while nothing found still counts. */
export const fileOutcome = (
  validations: readonly Validation[],
  { step, revision }: StepStatus,
  file: string,
): Outcome | undefined =>
  currentReport(step, revision) &&
  worst(resultsFor(validations, step).filter((result) => result.file === undefined || result.file === file));

/**
 * Where one file stands. Nobody approves a single file, but one that failed stands apart from the others. Those only wait
 * for the review, unless something failed about all of them or the reviewer asked for changes without naming a file.
 */
export function fileStatus(
  validations: readonly Validation[],
  { step, revision, status }: StepStatus,
  file: string,
): Progress {
  const failed = currentReport(step, revision)
    ? resultsFor(validations, step).filter((result) => result.outcome === 'fail')
    : [];
  if (failed.some((result) => result.file === file)) return 'needs changes';
  const isOnlyOthers = failed.length > 0 && failed.every((result) => result.file !== undefined);
  return status === 'needs changes' && isOnlyOthers ? 'in review' : status;
}
