/** What somebody means that a result is about. */
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import { addressOf, handedIn } from '#backend/rules/files.ts';
import { validationsFor } from '#backend/rules/validations.ts';
import { choose, pathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

type Takes = TakesOf<'result'>;

/** Its ID. One that needs evidence is refused without. */
function validationCalled({ here: { area }, asset, step, title, saved }: StepHere, { validation, evidence }: Takes) {
  const what = `a validation for ${title} of ${saved.text.name}`;
  const found = choose(validationsFor(area, asset, step), validation, what);
  if (found.evidence && !evidence) throw new Refused(`${found.name} needs evidence, so name a file that shows it`);
  return found.id;
}

/** One of the files that are handed in, by its path here or from the folder of the project, or by the end of either. */
function fileCalled({ step, saved, title }: StepHere, called: string): string {
  const folder = saved.folder === undefined || saved.folder === '' ? '' : `${saved.folder}/`;
  const paths = handedIn(step).map(addressOf);
  const file = pathCalled(paths, called.startsWith(folder) ? called.slice(folder.length) : called);
  if (file === undefined)
    throw new Refused(`${title} of ${saved.text.name} has no file ${called}. Use ${paths.join(', ')}`);
  return file;
}

export const aboutOf = (own: StepHere, takes: Takes) => ({
  validation: validationCalled(own, takes),
  ...(takes.file !== undefined && { file: fileCalled(own, takes.file) }),
  ...(takes.where !== undefined && { where: takes.where }),
});
