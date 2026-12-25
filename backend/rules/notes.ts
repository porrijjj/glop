import { listed } from './lists.ts';
import type { Area, Asset } from './shapes.ts';
import type { StepStatus } from './steps.ts';
import { resultsFor, unsettled, validationsFor, withoutResult } from './validations.ts';

/** What a maker or reviewer should know about a step besides its status. */
export function notesOn(area: Area, asset: Asset, { step, status, waiting, reopened, unchosen }: StepStatus): string[] {
  const start = [
    ...(waiting.length > 0 ? [`for ${listed(waiting)}`] : []),
    ...unchosen.map(({ group }) => `needs a tag for ${group.name}`),
  ];
  if (!step.files || status === 'changed') return start; // nothing recorded so far is about these files
  const validations = validationsFor(area, asset, step);
  const lacking = withoutResult(validations, step);
  const open = status === 'in review' ? unsettled(area, validations, step) : [];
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
