import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { type CurrentAsset, currentAsset } from '#backend/files/current.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { keyOf, withMissing } from '#backend/rules/plan.ts';
import type { Step } from '#backend/rules/shapes.ts';
import { assetCalled } from './changeable.ts';
import { type AreaHere, areaOf } from './checked.ts';

type Looks = Parameters<typeof standingOf>[2]['look'];

/** An asset that somebody goes on with. */
export interface AssetHere extends CurrentAsset {
  readonly saved: SavedAsset;
  readonly here: AreaHere;
  /** What is known about a file of the project. */
  readonly look: Looks;
  /** Where its steps stand. None while it breaks a rule. */
  readonly stands: NonNullable<Standing['now']>['steps'] | undefined;
  /** What is wrong with it. */
  readonly problems: readonly string[];
}

/** The asset with this name, unless somebody canceled it. */
export function assetGoingOn(now: Now, name: string): Pick<AssetHere, 'saved' | 'here'> & { current: CurrentAsset } {
  const saved = assetCalled(now, name);
  const here = areaOf(now, saved.text.area);
  const current = currentAsset(here.area, saved);
  const { canceled } = current.asset;
  if (canceled) {
    const { who, why } = canceled;
    const by = now.setup.team.find(({ id }) => id === who.by)?.name ?? who.by;
    throw new Refused(`${saved.text.name} was canceled by ${by}: ${why}\nResume it to go on with it`);
  }
  return { saved, here, current };
}

/** The asset with this name, unless nobody can go on with its steps now. */
export const assetHere = (now: Now, name: string): AssetHere => withSteps(now, assetGoingOn(now, name));

/** The same for one that somebody only takes something from, so it can also be canceled. */
export function assetThere(now: Now, name: string): AssetHere {
  const saved = assetCalled(now, name);
  const here = areaOf(now, saved.text.area);
  return withSteps(now, { saved, here, current: currentAsset(here.area, saved) });
}

function withSteps(now: Now, { saved, here, current }: ReturnType<typeof assetGoingOn>): AssetHere {
  const look = (file: string) => fileAt(now.db, file)?.found;
  const { now: standing, problems } = standingOf(saved, { ...here, team: now.setup.team }, { look });
  if (!current.today)
    throw new Refused(`${saved.text.name} has no plan, so correct this first: ${problems.join('\n')}`);
  return { ...current, saved, here, look, stands: standing?.steps, problems };
}

/** Its steps by their keys, also those without a line of their own yet. */
export const planned = ({ here, asset }: AssetHere): Map<string, Step> =>
  new Map(withMissing(here.area, asset).steps.map((step) => [keyOf(step), step]));

/** What people call a step, such as "Base, Bake". */
export function titleOf({ here, asset }: Pick<AssetHere, 'here' | 'asset'>, { stage, part }: Step): string {
  const names = [asset.parts?.find(({ id }) => id === part), here.area.stages.find(({ id }) => id === stage)];
  return names.flatMap((one) => one?.name ?? []).join(', ');
}
