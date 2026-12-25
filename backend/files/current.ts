/** An asset as it is now, each step with the report about the files it has. */
import { Invalid } from '#backend/rules/invalid.ts';
import { planOf } from '#backend/rules/plan.ts';
import { revisionsOf } from '#backend/rules/revision.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';
import { assetNow, type EarlierReview, History } from './history.ts';
import type { SavedAsset } from './read.ts';

export interface CurrentAsset {
  readonly asset: Asset;
  /** None while its steps make no plan. Then each step has its last report. */
  readonly revisions: ReadonlyMap<string, string>;
  /** Every review that isn't the one of its step, oldest first. */
  readonly earlier: readonly EarlierReview[];
}

export function currentAsset(area: Area, saved: SavedAsset): CurrentAsset {
  const history = new History(saved.events);
  const revisions = revisionsIn(area, assetNow(saved, history));
  return { asset: assetNow(saved, history, revisions), revisions, earlier: history.earlierReviews(revisions) };
}

/** They take only the plan and the files, so it doesn't matter yet which reports the asset has. */
function revisionsIn(area: Area, asset: Asset): ReadonlyMap<string, string> {
  try {
    return revisionsOf(planOf(area, asset));
  } catch (error) {
    if (error instanceof Invalid) return new Map();
    throw error;
  }
}
