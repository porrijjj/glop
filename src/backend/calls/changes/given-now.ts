/** What a step has now, the way it is saved with a status. */
import type { StagedEvent } from '#backend/files/events.ts';
import { withoutLinks } from '#backend/rules/files.ts';
import { idsOf } from '#backend/rules/lists.ts';
import type { FileOfStep, Result } from '#backend/rules/shapes.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { askedAt, resultsFor, reviewLooksAtStep, validationsFor } from '#backend/rules/validations.ts';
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

type Done = Required<Pick<Moved, 'given' | 'required'>>;

/**
 * What Done is for, and what the rules of now ask for to set it. Nothing else is ever compared with what the step has later, so
 * this has all that takes. A stage without a review requires no validation.
 */
export function doneFor({ type, work, step, here }: StepHere, found: StepWorkflow, isReview: boolean): Done {
  const validations = isReview ? validationsFor(type, work, step) : [];
  const properties = askedAt(type, step, isReview);
  const stages = idsOf(type.stages);
  return {
    given: {
      ...aboutNow(found),
      values: Object.fromEntries(Object.keys(properties).map((id) => [id, work.properties?.[id] ?? null])),
    },
    required: {
      review: isReview,
      validations: idsOf(validations.filter((one) => one.required)),
      properties,
      later: stages.slice(stages.indexOf(step.stage) + 1),
      known_stages: idsOf(here.extension.stages),
      ...(reviewLooksAtStep(validations) && { steps: [...found.on.direct] }),
    },
  };
}

/** The IDs of the results that count, which a reviewer sees. */
export function resultsSeen({ type, work, step }: StepHere, { results }: StepWorkflow): Pick<Moved, 'results'> {
  const ids = idsOf(resultsFor(validationsFor(type, work, step), results));
  return ids.length > 0 ? { results: ids } : {};
}
