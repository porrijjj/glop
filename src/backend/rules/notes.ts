import { joined } from './lists.ts';
import type { StagedWork, StagedType, Validation } from './shapes.ts';
import { standing, type StepWorkflow } from './steps.ts';
import { resultsFor, unsettled, validationsFor, withoutResult } from './validations.ts';

/** What still has to be chosen, which nobody has to have looked at its files for. */
export const choicesNeeded = ({ unchosen }: Pick<StepWorkflow, 'unchosen'>): string[] =>
  unchosen.map(({ property }) => `needs a choice for ${property.name}`);

export const stillOpen = ({ name }: Validation): string => `${name} is still open`;

/** What a maker or reviewer should know about a step besides its workflow progress. */
function notesOn(
  type: StagedType,
  work: StagedWork,
  { step, workflowProgress, waiting, reopened, unchosen }: StepWorkflow,
): string[] {
  const start = [...(waiting.length > 0 ? [`for ${joined(waiting)}`] : []), ...choicesNeeded({ unchosen })];
  if (!step.files || workflowProgress === 'changed') return start; // nothing recorded so far is about these files
  const validations = validationsFor(type, work, step);
  const lacking = withoutResult(validations, step);
  const open = workflowProgress === 'in review' ? unsettled(type, validations, step) : [];
  const counted = resultsFor(validations, step);
  const unused = (step.report?.results ?? []).filter((result) => !counted.includes(result));
  return [
    ...start,
    ...lacking.map(({ name, evidence }) => `needs ${name}${evidence ? ', with evidence' : ''}`),
    ...reopened
      .filter((validation) => !lacking.includes(validation) && !open.includes(validation))
      .map(({ name }) => `needs review of only the new result for ${name}`),
    ...open.map(stillOpen),
    ...[...new Set(unused.map((result) => result.validation))].map((id) => `ignores ${id} (does not apply here)`),
  ];
}

/**
 * Why an approval of this step would not count, whether it can start already or not. Nothing when it would. `isStrict` says
 * that the approval is there already and has to have everything that is required today.
 */
export function approvalProblems(type: StagedType, work: StagedWork, found: StepWorkflow, isStrict = false): string[] {
  const { step } = found;
  const validations = validationsFor(type, work, step);
  const results = resultsFor(validations, step);
  const failed = [...new Set(results.filter((one) => one.outcome === 'fail').map((one) => one.validation))];
  if (failed.length > 0)
    return failed.map((id) => `${validations.find((validation) => validation.id === id)?.name ?? id} failed`);
  const now = standing(type, work, found, isStrict);
  return now.workflowProgress === 'done'
    ? []
    : notesOn(type, work, { ...found, ...now, workflowProgress: 'in review', waiting: [] });
}
