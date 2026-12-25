/** The saved files of a record as the cache has them, so what is worked out from them fits everything else in an answer. */
import { Kept } from '#backend/cache/kept.ts';
import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import type { AreaHere } from '#backend/cache/setup.ts';
import { fileAt, type StoredRecord } from '#backend/cache/stored.ts';
import { earlierReviews } from '#backend/files/current.ts';
import type { EarlierReview } from '#backend/files/history.ts';
import { asFile, evidenceOf, handedIn } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { readAsset, readTask, userOf, type SavedAsset, type SavedTask } from '#backend/files/read.ts';

const readIn = (
  { db }: Now,
  { id, type, row: { place = '', folder } }: StoredRecord,
): SavedTask | SavedAsset | undefined => {
  const files = Kept.of(db, place);
  const found = { id, place, files: [...files.places.keys()] };
  return (type === 'asset' ? readAsset(files, { ...found, folder }) : readTask(files, found)).value;
};

/** The folder of a record, or the file of a user. None for what an extension brings. */
export const placeOf = ({ db }: Now, { id, type, row }: StoredRecord): string | undefined =>
  row.place ?? (type === 'user' ? [...Kept.shared(db).places.keys()].find((place) => userOf(place) === id) : undefined);

/** None for what isn't in a folder of its own, or can't be read. */
export const savedRecord = (now: Now, record: StoredRecord): SavedTask | SavedAsset | undefined =>
  record.row.place === undefined || record.type === undefined ? undefined : readIn(now, record);

/** An asset with where it stands. */
export interface AssetHere extends Pick<Standing, 'history' | 'ever'> {
  /** Every file it lists now. */
  readonly files: readonly ListedFile[];
  readonly saved: SavedAsset;
  readonly here: AreaHere;
  /** With its files as they were last seen, and as they were handed in. */
  readonly asset: Standing['asset'];
  readonly recorded: Standing['asset'];
  readonly steps: NonNullable<Standing['now']>['steps'];
  readonly stages: NonNullable<Standing['now']>['whole']['stages'];
  /** The reviews of files that are no longer those of their step, oldest first. */
  readonly earlier: readonly EarlierReview[];
}

const kept = new WeakMap<Now, Map<string, AssetHere | undefined>>();

/** None while nobody can say where it stands. One answer can ask for it again and again. */
export function savedAsset(now: Now, record: StoredRecord): AssetHere | undefined {
  const all = kept.get(now) ?? new Map<string, AssetHere | undefined>();
  kept.set(now, all);
  if (!all.has(record.id)) all.set(record.id, assetIn(now, record));
  return all.get(record.id);
}

function assetIn(now: Now, record: StoredRecord): AssetHere | undefined {
  const saved = record.row.stages ? savedRecord(now, record) : undefined;
  if (!saved || !('parts' in saved)) return undefined;
  const here = now.setup.areas.get(saved.text.area);
  if (!here) return undefined;
  const look = (file: string) => fileAt(now.db, file)?.found;
  const {
    asset,
    recorded,
    history,
    ever,
    now: standing,
  } = standingOf(saved, { ...here, team: now.setup.team }, { look });
  if (!standing) return undefined;
  const earlier = earlierReviews(here.area, saved);
  const { steps, whole } = standing;
  const files = [
    ...asset.steps.flatMap(handedIn),
    ...asset.steps.flatMap(({ live = [] }) => live.map(asFile)),
    ...asset.steps.flatMap(evidenceOf),
  ];
  return { saved, here, asset, recorded, history, ever, files, steps, stages: whole.stages, earlier };
}
