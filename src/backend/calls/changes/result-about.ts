/** What a result says, and what it is about. */
import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { addressOf, attachedTo } from '#backend/rules/files.ts';
import { toUse } from '#backend/rules/lists.ts';
import { looksAtStep, validationsFor } from '#backend/rules/validations.ts';
import { choose, ownPathCalled } from './choose.ts';
import { shownBy } from './shown-by.ts';
import { signedIfKnown } from './signed.ts';
import type { StepHere } from './step-called.ts';

type Takes = TakesOf<'result'>;

/** Its ID, with what a result for it is about. One that needs evidence is refused without. */
function validationCalled({ type, work, step, title, saved }: StepHere, { validation, evidence }: Takes) {
  const what = `a validation for ${title} of ${saved.text.name}`;
  const found = choose(validationsFor(type, work, step), validation, what);
  if (found.evidence && !evidence)
    throw new Refused(`${found.name} requires an evidence file. Pass one with --evidence`);
  return { validation: found.id, ...(looksAtStep([found]) && { looks_at: 'step' as const }) };
}

/** One of its files, by its path here or from the folder of the project, or by the end of either. With what is in it. */
function fileCalled({ step, saved, title }: StepHere, called: string) {
  const files = attachedTo(step);
  const paths = files.map(addressOf);
  const path = ownPathCalled(paths, saved.folder ?? '', called);
  const file = files.find((one) => addressOf(one) === path);
  if (!file) throw new Refused(`${title} of ${saved.text.name} has no file ${called}${toUse(paths)}`);
  return { file: addressOf(file), ...('path' in file && file.sha256 !== undefined && { sha256: file.sha256 }) };
}

const aboutOf = (own: StepHere, takes: Takes) => ({
  ...validationCalled(own, takes),
  ...(takes.file !== undefined && fileCalled(own, takes.file)),
  ...(takes.where !== undefined && { where: takes.where }),
});

/** All that the result says, and who says it. */
export function saidBy(now: Before, own: StepHere, takes: Takes, all: Change) {
  const evidence = shownBy(own, takes, all);
  const { outcome, finding } = takes;
  const said = { ...aboutOf(own, takes), outcome, finding, ...(evidence.length > 0 && { evidence }) };
  return { said, signed: signedIfKnown(now, takes), evidence };
}
