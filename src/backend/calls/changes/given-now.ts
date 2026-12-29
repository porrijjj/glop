/** What a step has now, the way it is saved with a status. */
import type { StagedEvent } from '#backend/files/events.ts';
import { withoutLinks } from '#backend/rules/files.ts';
import type { GivenFor } from '#backend/rules/given.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { StatusOfStep } from '#backend/rules/progress.ts';
import type { FileOfStep, Result } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { looksAtStep, resultsFor, validationsFor } from '#backend/rules/validations.ts';
import type { StepHere } from './step-called.ts';

export type Moved = Extract<StagedEvent, { what: 'moved' }>;

/** The files as they are now. One without a fingerprint is gone, and then nothing is saved. */
const kept = (files: readonly FileOfStep[] = []) =>
  files.flatMap((file) => {
    if ('link' in file) return file;
    return file.sha256 === undefined ? [] : { ...file, sha256: file.sha256 };
  });

export function filesNow({ step }: StepWorkflow): Pick<Moved, 'files' | 'supporting'> {
  const [files, supporting] = [kept(step.files), withoutLinks(kept(step.supporting))];
  return { ...(files.length > 0 && { files }), ...(supporting.length > 0 && { supporting }) };
}

/** Its files, and those of all that it is built on. */
export const aboutNow = ({ given: { files, earlier = {} } }: StepWorkflow): Result['about'] => ({
  files,
  ...(Object.keys(earlier).length > 0 && { earlier }),
});

/** Only Done is also about what the record says, since only that can be no longer so. */
export const givenFor = (found: StepWorkflow, to: StatusOfStep): GivenFor => ({
  ...aboutNow(found),
  ...(to === 'done' && { values: found.given.values ?? {} }),
});

/** What the rules of now ask for to set Done. A stage without a review requires no validation. */
export function rulesFor({ type, work, step }: StepHere, isReview: boolean): Pick<Moved, 'required' | 'looks_at'> {
  const all = isReview ? validationsFor(type, work, step) : [];
  return {
    required: { review: isReview, validations: idsOf(all.filter((one) => one.required)) },
    ...(looksAtStep(all) && { looks_at: 'step' }),
  };
}

/** The IDs of the results that count, which a reviewer sees. */
export function resultsSeen({ type, work, step }: StepHere, { results }: StepWorkflow): Pick<Moved, 'results'> {
  const ids = idsOf(resultsFor(validationsFor(type, work, step), results));
  return ids.length > 0 ? { results: ids } : {};
}
