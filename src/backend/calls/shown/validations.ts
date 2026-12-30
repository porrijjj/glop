import { overrideOf } from '#backend/rules/overrides.ts';
import { methodOf } from '#backend/rules/rows.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { outcomeOf, resultsFor, validationsFor } from '#backend/rules/validations.ts';
import { changedIn } from './changed-in.ts';
import { isReview, type Reviews } from './reviews.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';

/** The validations that apply to a step, each with what it found. */
function validationsOf({ here, type, work }: StagedHere, found: StepWorkflow, reviews: Reviews) {
  const tools = [...here.extension.tools, ...reviews.setup.own.named.tools];
  const { step, results } = found;
  return validationsFor(type, work, step).map((validation) => {
    const { id, name, proves, required, evidence } = validation;
    const outcome = outcomeOf(validation, results);
    const own = reviews.results(resultsFor([validation], results));
    const decided = methodOf(validation, tools);
    const overridden = overrideOf(found, id);
    return Object.assign(
      { id, name, proves, required, evidence, results: own },
      decided,
      outcome && { outcome },
      overridden !== undefined && { overridden },
    );
  });
}

/** What was found about a step, and what changed since. A review says nothing any more about other files than those it was about. */
export function foundOf(
  own: StagedHere,
  [key, found]: readonly [string, StepWorkflow],
  reviews: Reviews,
): Pick<Step, 'validations' | 'review' | 'outcome'> & ReturnType<typeof changedIn> {
  const { step, workflowProgress } = found;
  const known = { ...changedIn(key, found, own, reviews), validations: validationsOf(own, found, reviews) };
  if (!isReview(step.status)) return known;
  const review = reviews.review(step.status);
  if (workflowProgress === 'done') return { ...known, review, outcome: 'pass' };
  return { ...known, review, ...(workflowProgress === 'needs changes' && { outcome: 'fail' }) };
}
