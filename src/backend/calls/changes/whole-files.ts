/** Refuses a status while something is missing that a reviewer has to see. */
import { lookFor, placeIn } from '#backend/cache/made/on-disk.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { Known } from '#backend/files/asked-for.ts';
import { lacking } from '#backend/files/needed.ts';
import { lostEvidence } from '#backend/rules/disk.ts';
import { attachedTo, evidenceIn, withoutLinks } from '#backend/rules/files.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { StepHere } from './step-called.ts';

/** Whatever a file needs to show all that is in it has to be attached too. */
export function refuseWithoutOthers(now: Now, { step, saved: { folder = '' } }: StepHere, { real }: Known): void {
  const places = withoutLinks(attachedTo(step)).map(({ path }) => placeIn(folder, path));
  const lacks = lacking(now.types, real, places);
  if (lacks.length > 0) throw new Refused(lacks.join('\n'));
}

/** Whoever finishes a step counts on what the results that apply today show, so that has to be what somebody recorded. */
export function refuseLost({ type, work, saved: { folder = '' }, look }: StepHere, found: StepWorkflow): void {
  const { step } = found;
  const results = resultsFor(validationsFor(type, work, step), found.results);
  if (evidenceIn(results).length === 0) return;
  const lost = lostEvidence(results, lookFor({ ...work, steps: [{ ...step, results }] }, folder, { look }));
  if (lost.length > 0)
    throw new Refused([...lost, 'Restore the file or record a new result before setting it to Done'].join('\n'));
}
