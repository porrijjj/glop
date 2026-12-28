import { methodOf } from '#backend/rules/rows.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { outcomeOf, resultsFor, validationsFor } from '#backend/rules/validations.ts';
import { isReview, type Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';

/** The validations that apply to a step, each with what it found. */
function validationsOf({ here, type, work }: StagedHere, { step, results }: StepWorkflow, reviews: Reviews) {
  return validationsFor(type, work, step).map((validation) => {
    const { id, name, proves, required, evidence } = validation;
    const outcome = outcomeOf(validation, results);
    const own = reviews.results(resultsFor([validation], results));
    const decided = methodOf(validation, here.extension.tools);
    return Object.assign({ id, name, proves, required, evidence, results: own }, decided, outcome && { outcome });
  });
}

/** What was found about a step. A review says nothing any more about other files than those it was about. */
export function foundOf(
  own: StagedHere,
  found: StepWorkflow,
  reviews: Reviews,
): Pick<Step, 'validations' | 'review' | 'outcome'> {
  const { step, workflowProgress } = found;
  const validations = validationsOf(own, found, reviews);
  if (!isReview(step.status)) return { validations };
  const review = reviews.review(step.status);
  if (workflowProgress === 'done') return { validations, review, outcome: 'pass' };
  return { validations, review, ...(workflowProgress === 'needs changes' && { outcome: 'fail' }) };
}
