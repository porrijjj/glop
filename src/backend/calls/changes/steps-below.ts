/** The earlier steps that a review of a step also looks at. In a fork, one of them is in other work. */
import { currentStaged } from '#backend/files/current.ts';
import { goesThroughStages, isDeleted } from '#backend/files/read.ts';
import { belowProblems, keyBelow } from '#backend/rules/fork.ts';
import type { Sentence } from '#backend/rules/sentence.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { lookedAtBelow } from '#backend/rules/stands-on.ts';
import type { StepWorkflow } from '#backend/rules/step.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { type StepHere, waitingFor } from './step-called.ts';

/** Each with the folder that its files are in, and the extension that brings its stage. */
export function stepsBelow({ type, work, saved: { folder }, others }: StepHere, { given }: StepWorkflow) {
  const own = lookedAtBelow(work, given).map((step) => ({ step, folder, extension: type.extension.id }));
  const { forked_from: on } = work;
  const below =
    on && Object.hasOwn(given.earlier ?? {}, keyBelow(on))
      ? others.record(on.says?.id ?? on.origin.id)?.value
      : undefined;
  if (!on || !below || isDeleted(below) || !goesThroughStages(below)) return own;
  const found = currentStaged(below).work.steps.filter((step) => keyOf(step) === on.step);
  const extension = extensionOf(below.stagedType);
  return [...own, ...found.map((step) => ({ step, folder: below.folder, extension }))];
}

/** What a step waits for, and why the step below a fork can't go on. `after` ends the first of these. */
export const whyWaiting = (own: StepHere, { waiting }: StepWorkflow, after: string): Sentence[] => [
  `${waitingFor(own, own.step, waiting)}${after}`,
  ...belowProblems(own.work),
];

/**
 * Why nobody can say anything yet that is also about the step below a fork. While that isn't Done, its files can be others than
 * those that the fork uses.
 */
export function whyNotYet(own: StepHere, { on }: StepWorkflow): string | undefined {
  const { forked_from: below } = own.work;
  if (!below || below.says?.step?.isDone === true) return undefined;
  const key = keyBelow(below);
  return on.below.includes(key) ? waitingFor(own, own.step, [key]) : undefined;
}
