import { joined } from './lists.ts';
import type { Asset, AssetType } from './shapes.ts';
import { standing, type StepWorkflow } from './steps.ts';
import { resultsFor, unsettled, validationsFor, withoutResult } from './validations.ts';

/** What still has to be chosen, which nobody has to have looked at its files for. */
export const choicesNeeded = ({ unchosen }: Pick<StepWorkflow, 'unchosen'>): string[] =>
  unchosen.map(({ property }) => `needs a choice for ${property.name}`);

/** What a maker or reviewer should know about a step besides its workflow progress. */
function notesOn(
  type: AssetType,
  asset: Asset,
  { step, workflow, waiting, reopened, unchosen }: StepWorkflow,
): string[] {
  const start = [...(waiting.length > 0 ? [`for ${joined(waiting)}`] : []), ...choicesNeeded({ unchosen })];
  if (!step.files || workflow === 'changed') return start; // nothing recorded so far is about these files
  const validations = validationsFor(type, asset, step);
  const lacking = withoutResult(validations, step);
  const open = workflow === 'in review' ? unsettled(type, validations, step) : [];
  const counted = resultsFor(validations, step);
  const unused = (step.report?.results ?? []).filter((result) => !counted.includes(result));
  return [
    ...start,
    ...lacking.map(({ name, evidence }) => `needs ${name}${evidence ? ', with evidence' : ''}`),
    ...reopened
      .filter((validation) => !lacking.includes(validation) && !open.includes(validation))
      .map(({ name }) => `needs a review that covers ${name}`),
    ...open.map(({ name }) => `${name} is still open`),
    ...[...new Set(unused.map((result) => result.validation))].map((id) => {
      const applies = validations.some((validation) => validation.id === id);
      return `ignores ${id} (${applies ? 'missing evidence' : 'does not apply here'})`;
    }),
  ];
}

/** Why an approval of this step would not count, whether it can start already or not. Nothing when it would. */
export function approvalProblems(type: AssetType, asset: Asset, found: StepWorkflow): string[] {
  const { step, revision } = found;
  const validations = validationsFor(type, asset, step);
  const results = resultsFor(validations, step);
  const failed = [...new Set(results.filter((one) => one.outcome === 'fail').map((one) => one.validation))];
  if (failed.length > 0)
    return failed.map((id) => `${validations.find((validation) => validation.id === id)?.name ?? id} failed`);
  const now = standing(type, asset, step, revision);
  return now.workflow === 'done' ? [] : notesOn(type, asset, { ...found, ...now, workflow: 'in review', waiting: [] });
}
