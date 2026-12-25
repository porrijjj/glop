import { handedIn } from '#backend/rules/files.ts';
import { validationOutcome } from '#backend/rules/outcomes.ts';
import type { StepWorkflow } from '#backend/rules/steps.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { Reports } from './reports.ts';
import type { AssetHere } from './saved.ts';

/** The validations that apply to a step, each with what it found. */
export function validationsOf({ here: { area }, asset }: AssetHere, found: StepWorkflow, reports: Reports) {
  const { step, revision } = found;
  const report = step.report ?? { revision, results: [] };
  return validationsFor(area, asset, step).map((validation) => {
    const { id, name, proves, required, evidence } = validation;
    const outcome = validationOutcome(validation, found);
    const results = reports.results(report, resultsFor([validation], step), handedIn(step));
    return Object.assign({ id, name, proves, required, evidence, results }, outcome && { outcome });
  });
}
