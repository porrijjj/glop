/** The files that whoever sets a step to Done counts on, as what somebody looked at and what shows what they found. */
import { lookFor, placeIn } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { lostEvidence } from '#backend/rules/disk.ts';
import { attachedTo, evidenceIn, withoutLinks } from '#backend/rules/files.ts';
import type { Result } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { StepHere } from './step-called.ts';
import { stepsBelow } from './steps-below.ts';

/** Those that apply today. */
const resultsOf = ({ type, work, step }: StepHere, { results }: StepWorkflow): Result[] =>
  resultsFor(validationsFor(type, work, step), results);

/** Whoever finishes a step counts on what the results that apply today show, so that has to be what somebody recorded. */
export function refuseLost(own: StepHere, found: StepWorkflow): void {
  const { work, saved, look } = own;
  const { folder = '' } = saved;
  const results = resultsOf(own, found);
  if (evidenceIn(results).length === 0) return;
  const lost = lostEvidence(results, lookFor({ ...work, steps: [{ ...found.step, results }] }, folder, { look }));
  if (lost.length > 0)
    throw new Refused([...lost, 'Restore the file or record a new result before setting it to Done'].join('\n'));
}

/** Where these files of a record are, from the folder of the project. */
export const placesOf = (folder: string | undefined, files: Parameters<typeof withoutLinks>[0]): string[] =>
  withoutLinks(files).map(({ path }) => placeIn(folder ?? '', path));

/** Where those are: its own files and all that it is built on, which its revision covers, and the evidence of its results. */
export const reliedOn = (own: StepHere, found: StepWorkflow): ReadonlySet<string> =>
  new Set([
    ...placesOf(own.saved.folder, [...attachedTo(own.step), ...evidenceIn(resultsOf(own, found))]),
    ...stepsBelow(own, found).flatMap(({ step, folder }) => placesOf(folder, attachedTo(step))),
  ]);
