/** Where an asset stands with its files as they are now, and what is wrong with it. */
import type { Media } from '#backend/cache/media.ts';
import type { AreaHere, Setup } from '#backend/cache/setup.ts';
import { branchProblems, type CurrentAsset, currentAsset } from '#backend/files/current.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { type AssetStatus, assetStatus } from '#backend/rules/asset.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import type { Asset } from '#backend/rules/shapes.ts';
import { workflowOf, type StepWorkflow } from '#backend/rules/steps.ts';
import { projectTagProblems } from '#backend/rules/tags.ts';
import { asOnDisk, lookFor, type OnDisk, lostProblems, missingProblems, turnedProblems } from './on-disk.ts';

export interface Standing extends Pick<CurrentAsset, 'history' | 'ever'> {
  /** With its files as they are now, and as they were handed in. */
  readonly asset: Asset;
  readonly recorded: Asset;
  /** None while it breaks a rule. */
  readonly now: { readonly steps: ReadonlyMap<string, StepWorkflow>; readonly whole: AssetStatus } | undefined;
  readonly problems: readonly string[];
}

interface FilesNow {
  /** None while nobody knows where they are. */
  readonly found?: OnDisk;
  /** What keeps somebody from opening one, such as another program. */
  readonly closed?: readonly string[];
}

function filesOf(asset: Asset, folder: string | undefined, media: Pick<Media, 'look'>): FilesNow {
  if (folder === undefined) return {};
  try {
    return { found: lookFor(asset, folder, media) };
  } catch (error) {
    if (error instanceof Invalid) return { closed: error.problems };
    throw error;
  }
}

export function standingOf(
  saved: SavedAsset,
  { area, tags, unknown, team }: AreaHere & Pick<Setup, 'team'>,
  media: Pick<Media, 'look'>,
): Standing {
  const { asset: recorded, history, ever } = currentAsset(area, saved);
  if (unknown !== undefined) return { asset: recorded, recorded, history, ever, now: undefined, problems: [unknown] };
  const { found, closed = [] } = filesOf(recorded, saved.folder, media);
  if (closed.length > 0)
    return {
      asset: recorded,
      recorded,
      history,
      ever,
      now: undefined,
      problems: [...branchProblems(recorded, history), ...closed],
    };
  const asset = found ? asOnDisk(recorded, found) : recorded;
  const problems = [
    ...branchProblems(recorded, history),
    ...(found ? turnedProblems(recorded, found) : []),
    ...projectTagProblems(tags, asset),
  ];
  try {
    const steps = workflowOf(area, asset, team, ever.paths);
    const whole = assetStatus(area, asset, steps);
    const revisions = new Map(Array.from(steps, ([key, step]) => [key, step.revision]));
    problems.push(...(found ? missingProblems(area, asset, revisions, found) : lostProblems(asset)));
    return { asset, recorded, history, ever, now: { steps, whole }, problems };
  } catch (error) {
    if (error instanceof Invalid)
      return { asset, recorded, history, ever, now: undefined, problems: [...problems, ...error.problems] };
    throw error;
  }
}
