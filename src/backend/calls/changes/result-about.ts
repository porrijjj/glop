/** What somebody means that a result is about. */
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { addressOf, handedIn } from '#backend/rules/files.ts';
import { toUse } from '#backend/rules/lists.ts';
import { validationsFor } from '#backend/rules/validations.ts';
import { choose, ownPathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

type Takes = TakesOf<'result'>;

/** Its ID. One that needs evidence is refused without. */
function validationCalled({ type, asset, step, title, saved }: StepHere, { validation, evidence }: Takes) {
  const what = `a validation for ${title} of ${saved.text.name}`;
  const found = choose(validationsFor(type, asset, step), validation, what);
  if (found.evidence && !evidence)
    throw new Refused(`${found.name} requires an evidence file. Pass one with --evidence`);
  return found.id;
}

/** One of the files that are handed in, by its path here or from the folder of the project, or by the end of either. */
function fileCalled({ step, saved, title }: StepHere, called: string): string {
  const paths = handedIn(step).map(addressOf);
  const file = ownPathCalled(paths, saved.folder ?? '', called);
  if (file === undefined) throw new Refused(`${title} of ${saved.text.name} has no file ${called}${toUse(paths)}`);
  return file;
}

export const aboutOf = (own: StepHere, takes: Takes) => ({
  validation: validationCalled(own, takes),
  ...(takes.file !== undefined && { file: fileCalled(own, takes.file) }),
  ...(takes.where !== undefined && { where: takes.where }),
});
