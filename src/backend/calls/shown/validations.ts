import { handedIn } from '#backend/rules/files.ts';
import { reviewOutcome, validationOutcome } from '#backend/rules/outcomes.ts';
import { methodOf } from '#backend/rules/rows.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { Reports } from './reports.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';

/** The validations that apply to a step, each with what it found. */
function validationsOf({ here, type, work }: StagedHere, found: StepWorkflow, reports: Reports) {
  const { step, revision } = found;
  const report = step.report ?? { revision, results: [] };
  return validationsFor(type, work, step).map((validation) => {
    const { id, name, proves, required, evidence } = validation;
    const outcome = validationOutcome(validation, found);
    const results = reports.results(report, resultsFor([validation], step), handedIn(step));
    const decided = methodOf(validation, here.extension.tools);
    return Object.assign({ id, name, proves, required, evidence, results }, decided, outcome && { outcome });
  });
}

/** Why its approval no longer counts, if it doesn't. Those without a result need one before anybody can look at them. */
function reopenedIn(found: StepWorkflow): Pick<Step, 'reopened'> {
  const { reopened } = found;
  const unrun = reopened.filter((validation) => validationOutcome(validation, found) === undefined);
  const again = (unrun.length > 0 ? unrun : reopened).map(({ id }) => id);
  if (again.length === 0) return {};
  return { reopened: { why: unrun.length > 0 ? 'no result' : 'not seen', validations: again } };
}

/** What was found about a step. */
export function foundOf(own: StagedHere, found: StepWorkflow, reports: Reports) {
  const { step } = found;
  const review = step.report?.review;
  const validations = validationsOf(own, found, reports);
  const outcome = reviewOutcome(found);
  return {
    validations,
    ...(review && { review: reports.review(keyOf(step), review) }),
    ...(outcome && { outcome }),
    ...reopenedIn(found),
  };
}
