/** What a reviewer overrides with Done. */
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { GivenStatus } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { deciding, lacksResult, outcomeOf, validationsFor } from '#backend/rules/validations.ts';
import { choose } from './choose.ts';
import type { StepHere } from './step-called.ts';

/**
 * The reason for each, by its ID. Only what a tool decides has to be overridden, since of anything else a reviewer can record what
 * they found themselves. It doesn't have to fail first.
 */
export function overridesCalled(
  { type, work, step, title, saved }: StepHere,
  { results }: StepWorkflow,
  { override }: TakesOf<'move'>,
): Pick<GivenStatus, 'overridden'> {
  if (override === undefined) return {};
  const all = validationsFor(type, work, step);
  const overridden = Object.entries(override).map(([called, reason]) => {
    const validation = choose(all, called, `a validation for ${title} of ${saved.text.name}`);
    const { id, name } = validation;
    if (!deciding(validation, type.tools))
      throw new Refused(`${name} is not decided by a tool. Record your own finding with glopper result instead`);
    if (outcomeOf(validation, results) === 'pass' && !lacksResult(validation, step, results))
      throw new Refused(`${name} passed, so there is nothing to override`);
    return [id, reason] as const;
  });
  return { overridden: Object.fromEntries(overridden) };
}
