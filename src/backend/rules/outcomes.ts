/** What the page says about the files of a step besides how far it is: what was found about each. */
import { addressOf } from './files.ts';
import type { FileOfStep, Outcome, StagedType, StagedWork } from './shapes.ts';
import type { StepWorkflow } from './step.ts';
import { resultsFor, validationsFor, worst } from './validations.ts';

/** The worst that was found about one file, or none while nothing found still counts. */
export const fileOutcome = (
  { type, work }: { readonly type: StagedType; readonly work: StagedWork },
  { step, results }: Pick<StepWorkflow, 'step' | 'results'>,
  file: FileOfStep,
): Outcome | undefined =>
  worst(
    resultsFor(validationsFor(type, work, step), results).filter(
      (result) => result.file === undefined || result.file === addressOf(file),
    ),
  );
