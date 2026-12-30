/** What the tool of a validation is told about the files. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Question } from '#backend/extensions/question.ts';
import { addressOf } from '#backend/rules/files.ts';
import type { ListedFile, Step, Validation } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { looksAtStep } from '#backend/rules/validations.ts';
import { extensionOf, ofProject, ownId, wholeId } from '#backend/rules/whole-ids.ts';
import type { StepHere } from './step-called.ts';
import { stepsBelow } from './steps-below.ts';

/** Each file by its name in the project. */
function about({ stage, part, files = [], supporting = [] }: Step, folder = '') {
  const asked = (file: ListedFile) => ('link' in file ? { link: file.link } : { name: placeIn(folder, file.path) });
  return { stage, ...(part !== undefined && { part }), files: files.map(asked), supporting: supporting.map(asked) };
}

/** The stages as the file writes them that brings the validation: a project says the extension of each too. */
export function questionFor(own: StepHere, found: StepWorkflow, validation: Validation): Question {
  const isOfProject = extensionOf(validation.id) === ofProject('validations');
  const named = (step: Step, extension: string): Step =>
    isOfProject ? { ...step, stage: wholeId(extension, step.stage) } : step;
  const below = looksAtStep([validation]) ? undefined : stepsBelow(own, found);
  return {
    validation: ownId(validation.id),
    ...about(named(own.step, own.type.extension.id), own.saved.folder),
    ...(below && { below: below.map(({ step, folder, extension }) => about(named(step, extension), folder)) }),
  };
}

/** What the step calls each of its files, by the name that the tool is given. */
export const addressesOf = ({ step, saved: { folder = '' } }: StepHere): ReadonlyMap<string, string> =>
  new Map((step.files ?? []).map((file) => ['link' in file ? file.link : placeIn(folder, file.path), addressOf(file)]));
