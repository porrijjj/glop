/** The files that a step has, for whoever adds some or takes some off. */
import { placeIn } from '#backend/cache/made/on-disk.ts';
import { Refused } from '#backend/cache/refused.ts';
import { addressOf, attachedTo, isAddress } from '#backend/rules/files.ts';
import { toUse } from '#backend/rules/lists.ts';
import { ownPathCalled } from './choose.ts';
import type { StepHere } from './step-called.ts';

/** Somebody reviews these files now, so they have to stay what they are. */
export function refuseLocked({ step, title }: StepHere): void {
  if (step.status?.to === 'in review')
    throw new Refused(`${title} is In review, so its files can't change. Set another status first`);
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
