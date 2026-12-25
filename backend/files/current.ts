/** An asset as it is now, each step with the report about the files it has. */
import { Invalid } from '#backend/rules/invalid.ts';
import { keyOf, planOf } from '#backend/rules/plan.ts';
import { belowOf, revisionsOf } from '#backend/rules/revision.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';
import { Ever } from './ever.ts';
import { type EarlierReview, History, type Today } from './history.ts';
import { assetNow } from './now.ts';
import type { SavedAsset } from './read.ts';

export interface CurrentAsset {
  readonly asset: Asset;
  /** None while its steps make no plan. Then each step has its last report. */
  readonly today: Today | undefined;
  readonly history: History;
  readonly ever: Ever;
}

/** `history` is what happened to it up to the moment somebody asks about. */
export function currentAsset(area: Area, saved: SavedAsset, history = new History(saved.events)): CurrentAsset {
  const today = todayIn(area, assetNow(saved, history));
  return { asset: assetNow(saved, history, today), today, history, ever: new Ever(saved) };
}

/** Every review that isn't the one of its step, oldest first. */
export function earlierReviews(area: Area, saved: SavedAsset): readonly EarlierReview[] {
  const { history, today } = currentAsset(area, saved);
  return history.earlierReviews(today);
}

/** What was handed in for a step before the files it has now. */
export interface EarlierHandIn {
  readonly handIn: NonNullable<EarlierReview['handIn']>;
  /** The last one it had. None when another branch had already gone on. */
  readonly revision: string | undefined;
}

/** The newest first. The same files with other names are no other hand-in. */
export function earlierHandIns(area: Area, saved: SavedAsset, key: string): EarlierHandIn[] {
  const history = new History();
  const revisions = new Map<string, string | undefined>();
  const revision = () => todayIn(area, assetNow(saved, history))?.revisions.get(key);
  const now = () => history.judged(key)?.names.hand_in ?? '';
  const own = saved.events.filter((event) => event.what === 'handed in' && event.step === key).map(({ id }) => id);
  for (const event of saved.events) {
    if (own.includes(event.id)) revisions.set(now(), revision());
    history.add(event);
  }
  const others = new Set(own.toReversed().flatMap((id) => history.handIn(id) ?? []));
  return [...others].filter(({ id }) => id !== now()).map((handIn) => ({ handIn, revision: revisions.get(handIn.id) }));
}

/** What two branches did to a step without knowing of each other. */
export const branchProblems = ({ steps }: Asset, history: History): string[] =>
  steps.flatMap((step) => history.problems(keyOf(step)));

function todayIn(area: Area, asset: Asset): Today | undefined {
  try {
    const plan = planOf(area, asset);
    return { revisions: revisionsOf(plan), below: belowOf(plan) };
  } catch (error) {
    if (error instanceof Invalid) return undefined;
    throw error;
  }
}
