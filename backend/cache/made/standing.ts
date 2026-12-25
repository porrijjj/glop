/** Where an asset stands with its files as they are now, and what is wrong with it. */
import type { Media } from '#backend/cache/media.ts';
import type { AreaHere, Setup } from '#backend/cache/setup.ts';
import { branchProblems, currentAsset } from '#backend/files/current.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { type AssetStatus, assetStatus } from '#backend/rules/asset.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import type { Asset } from '#backend/rules/shapes.ts';
import { workflowOf, type StepWorkflow } from '#backend/rules/steps.ts';
import { projectTagProblems } from '#backend/rules/tags.ts';
import { asOnDisk, lookFor, lostProblems, missingProblems, turnedProblems } from './on-disk.ts';

export interface Standing {
  /** With its files as they are now, and as they were handed in. */
  readonly asset: Asset;
  readonly recorded: Asset;
  /** None while it breaks a rule. */
  readonly now: { readonly steps: ReadonlyMap<string, StepWorkflow>; readonly whole: AssetStatus } | undefined;
  readonly problems: readonly string[];
}

export function standingOf(
  saved: SavedAsset,
  { area, tags, team }: AreaHere & Pick<Setup, 'team'>,
  media: Pick<Media, 'look'>,
): Standing {
  const { asset: recorded, history } = currentAsset(area, saved);
  const found = saved.folder === undefined ? undefined : lookFor(recorded, saved.folder, media);
  const asset = found ? asOnDisk(recorded, found) : recorded;
  const problems = [
    ...branchProblems(recorded, history),
    ...(found ? turnedProblems(recorded, found) : []),
    ...projectTagProblems(tags, asset),
  ];
  try {
    const steps = workflowOf(area, asset, team);
    const whole = assetStatus(area, asset, steps);
    const revisions = new Map(Array.from(steps, ([key, step]) => [key, step.revision]));
    problems.push(...(found ? missingProblems(area, asset, revisions, found) : lostProblems(asset)));
    return { asset, recorded, now: { steps, whole }, problems };
  } catch (error) {
    if (error instanceof Invalid)
      return { asset, recorded, now: undefined, problems: [...problems, ...error.problems] };
    throw error;
  }
}
