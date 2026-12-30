/** What to do when a validation keeps somebody from setting Done. */
import { idsOf } from '#backend/rules/lists.ts';
import { deciding, lacksResult, outcomeOf, validationsFor, whyWrong } from '#backend/rules/validations.ts';
import type { OwnSetter } from './reviewer.ts';
import type { Setting } from './status-called.ts';
import type { StepHere } from './step-called.ts';
import { validateWith } from './validate-with.ts';

/** Only about what a tool decides. Whoever may not review it never hears how to override one. */
export function hintsFor(own: StepHere, setting: Setting, { isOwnWork, mayReview }: OwnSetter): string[] {
  const { type, work, step } = own;
  const { found, to, isReview, overridden = {} } = setting;
  if (to !== 'done') return [];
  const ofTools = validationsFor(type, work, step).filter(
    (one) => one.required && deciding(one, type.tools) !== undefined && !Object.hasOwn(overridden, one.id),
  );
  const isToRun = ofTools.some((one) => whyWrong(type, one) === undefined && lacksResult(one, step, found.results));
  const failed = ofTools.filter((one) => outcomeOf(one, found.results) === 'fail');
  const options = idsOf(failed).map((id) => `--override "${id}=REASON"`);
  return [
    ...(isToRun ? [`Run ${validateWith(own)} first`] : []),
    ...(isReview && !isOwnWork && mayReview && options.length > 0
      ? [`If the tool is wrong, add ${options.join(' ')}`]
      : []),
  ];
}
