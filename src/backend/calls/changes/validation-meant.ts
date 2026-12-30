import type { Validation } from '#backend/rules/shapes.ts';
import { validationsFor } from '#backend/rules/validations.ts';
import { wholeIn } from '#backend/rules/whole-ids.ts';
import { chooseBrought } from './choose.ts';
import type { StepHere } from './step-called.ts';

/** The validation of a step that somebody means. One of the project can have the ID that an extension also uses. */
export function validationMeant({ type, work, step, title, saved }: StepHere, called: string): Validation {
  const all = validationsFor(type, work, step).map((one) => ({
    id: wholeIn(type.extension.id, one.id),
    name: one.name,
    one,
  }));
  return chooseBrought(all, called, `a validation for ${title} of ${saved.text.name}`).one;
}
