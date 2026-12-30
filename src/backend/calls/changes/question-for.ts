/** What the tool of a validation is told about the files. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Question } from '#backend/extensions/question.ts';
import { addressOf } from '#backend/rules/files.ts';
import type { ListedFile, Step, Validation } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { looksAtStep } from '#backend/rules/validations.ts';

import type { StepHere } from './step-called.ts';
import { stepsBelow } from './steps-below.ts';

/** Each file by its name in the project. */
function about({ stage, part, files = [], supporting = [] }: Step, folder = '') {
  const asked = (file: ListedFile) => ('link' in file ? { link: file.link } : { name: placeIn(folder, file.path) });
  return { stage, ...(part !== undefined && { part }), files: files.map(asked), supporting: supporting.map(asked) };
}

export function questionFor(own: StepHere, found: StepWorkflow, validation: Validation): Question {
  const below = looksAtStep([validation]) ? undefined : stepsBelow(own, found);
  return {
    validation: validation.id,
    ...about(own.step, own.saved.folder),
    ...(below && { below: below.map(({ step, folder }) => about(step, folder)) }),
  };
}

/** What the step calls each of its files, by the name that the tool is given. */
export const addressesOf = ({ step, saved: { folder = '' } }: StepHere): ReadonlyMap<string, string> =>
  new Map((step.files ?? []).map((file) => ['link' in file ? file.link : placeIn(folder, file.path), addressOf(file)]));
