/** What the tool of a validation is told about the files. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Question } from '#backend/extensions/question.ts';
import { addressOf } from '#backend/rules/files.ts';
import { keyOf } from '#backend/rules/plan.ts';
import type { ListedFile, Step, Validation } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { looksAtStep } from '#backend/rules/validations.ts';
import type { StepHere } from './step-called.ts';

/** Each file by its name in the project. */
export function questionFor(own: StepHere, { given }: StepWorkflow, validation: Validation): Question {
  const { step, saved, work } = own;
  const asked = (file: ListedFile) =>
    'link' in file ? { link: file.link } : { name: placeIn(saved.folder ?? '', file.path) };
  const about = ({ stage, part, files = [], supporting = [] }: Step) => ({
    stage,
    ...(part !== undefined && { part }),
    files: files.map(asked),
    supporting: supporting.map(asked),
  });
  const below = work.steps.filter((one) => keyOf(one) in (given.earlier ?? {}));
  return { validation: validation.id, ...about(step), ...(!looksAtStep([validation]) && { below: below.map(about) }) };
}

/** What the step calls each of its files, by the name that the tool is given. */
export const addressesOf = ({ step, saved: { folder = '' } }: StepHere): ReadonlyMap<string, string> =>
  new Map((step.files ?? []).map((file) => ['link' in file ? file.link : placeIn(folder, file.path), addressOf(file)]));
