import { handedIn } from '#backend/rules/files.ts';
import { reviewOutcome, validationOutcome } from '#backend/rules/outcomes.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { currentReport } from '#backend/rules/revision.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { Reports } from './reports.ts';
import type { AssetHere } from './saved.ts';
import type { Step } from './stages.ts';

/** The validations that apply to a step, each with what it found. */
function validationsOf({ here: { area }, asset }: AssetHere, found: StepWorkflow, reports: Reports) {
  const { step, revision } = found;
  const report = step.report ?? { revision, results: [] };
  return validationsFor(area, asset, step).map((validation) => {
    const { id, name, proves, required, evidence } = validation;
    const outcome = validationOutcome(validation, found);
    const results = reports.results(report, resultsFor([validation], step), handedIn(step));
    return Object.assign({ id, name, proves, required, evidence, results }, outcome && { outcome });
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

/** What was found about a step, and whether that still counts. */
export function foundOf(own: AssetHere, found: StepWorkflow, reports: Reports) {
  const { step, revision } = found;
  const review = step.report?.review;
  const validations = validationsOf(own, found, reports);
  const outcome = reviewOutcome(found);
  const hasSaid = review !== undefined || validations.some(({ results }) => results.length > 0);
  return {
    validations,
    ...(review && { review: reports.review(keyOf(step), review) }),
    ...(outcome && { outcome }),
    outdated: hasSaid && !currentReport(step, revision),
    ...reopenedIn(found),
  };
}
