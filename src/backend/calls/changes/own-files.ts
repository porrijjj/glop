/** The files that a step has, for whoever adds some or takes some off. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import type { Standing } from '#backend/cache/made/standing.ts';
import { Refused } from '#backend/cache/refused.ts';
import { addressOf, attachedTo, isAddress } from '#backend/rules/files.ts';
import { inheritedProblem } from '#backend/rules/fork.ts';
import { toUse } from '#backend/rules/lists.ts';
import { keyOf } from '#backend/rules/plan.ts';
import { ownPathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

/**
 * Somebody reviews these files now, so they have to stay what they are. That goes by how far the step is, since its stage can
 * need no review any more.
 */
export function refuseLocked({ key, step, stands, title }: StepHere): void {
  const progress = stands ? stands.get(key)?.workflowProgress : step.status?.to;
  if (progress === 'in review')
    throw new Refused(`${title} is In review, so its files can't change. Set another status first`);
}

/**
 * Refuses files that a fork can't have, going by what the step has with them. Somebody can have changed one already, and that is
 * no reason to save it too.
 */
export function refuseInherited({ work }: Pick<Standing, 'work'>, key: string): void {
  const step = work.steps.find((one) => keyOf(one) === key);
  const problem = inheritedProblem(work, key, step);
  if (problem !== undefined) throw new Refused(problem);
}

/** Those that somebody means, each once. */
export function filesCalled({ step, saved, title }: StepHere, all: readonly string[]): string[] {
  const paths = attachedTo(step).map(addressOf);
  const named = all.map((called) => {
    const path = ownPathCalled(paths, saved.folder ?? '', called);
    if (path === undefined) throw new Refused(`${title} has no file ${called}${toUse(paths)}`);
    return path;
  });
  return [...new Set(named)];
}

/** The same as they are called in the project. */
export const placesOf = ({ saved: { folder = '' } }: StepHere, paths: readonly string[]): string[] =>
  paths.map((path) => (isAddress(path) ? path : placeIn(folder, path)));
