/** The validation that a result is for. */
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { Looked } from '#backend/rules/given.ts';
import type { Validation } from '#backend/rules/shapes.ts';
import { deciding, looksAtStep, validationsFor, whyWrong } from '#backend/rules/validations.ts';
import { choose } from './choose.ts';
import type { StepHere } from './step-called.ts';
import { validateWith } from './validate-with.ts';

/** What a result for these is about besides the files of its own step, the way it is saved. */
export const reachOf = (validations: readonly Validation[]): Pick<Looked, 'looks_at'> =>
  looksAtStep(validations) ? { looks_at: 'step' } : {};

/** Its ID, with what a result for it is about. One that needs evidence is refused without. */
export function validationCalled(own: StepHere, { validation, evidence }: TakesOf<'result'>) {
  const { type, work, step, title, saved } = own;
  const found = choose(validationsFor(type, work, step), validation, `a validation for ${title} of ${saved.text.name}`);
  const wrong = whyWrong(type, found);
  if (wrong !== undefined) throw new Refused(`Cannot record a result for ${found.name}. ${wrong}`);
  const tool = deciding(found, type.tools);
  if (tool) throw new Refused(`${found.name} is decided by ${tool.name}. Run ${validateWith(own, found.id)}`);
  if (found.evidence && !evidence)
    throw new Refused(`${found.name} requires an evidence file. Pass one with --evidence`);
  return { validation: found.id, ...reachOf([found]) };
}
