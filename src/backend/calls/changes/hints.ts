/** What to do when a validation keeps somebody from setting Done. */
import { deciding, lacksResult, validationsFor } from '#backend/rules/validations.ts';
import type { Setting } from './status-called.ts';
import type { StepHere } from './step-called.ts';
import { validateWith } from './validate-with.ts';

/** Only about what a tool decides. */
export function hintsFor(own: StepHere, { found, to }: Setting): string[] {
  const { type, work, step } = own;
  const isToRun = validationsFor(type, work, step).some(
    (one) => one.required && deciding(one, type.tools) !== undefined && lacksResult(one, step, found.results),
  );
  return to === 'done' && isToRun ? [`Run ${validateWith(own)} first`] : [];
}
