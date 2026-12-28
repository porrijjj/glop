/** The saved files of a record as the cache has them, so what is worked out from them fits everything else in an answer. */
import { Kept } from '#backend/cache/kept.ts';
import { type Standing, standingOf } from '#backend/cache/made/standing.ts';
import type { Now } from '#backend/cache/now.ts';
import { type ExtensionHere, userWith } from '#backend/cache/setup.ts';
import { type StoredRecord } from '#backend/cache/stored.ts';
import { currentStaged, earlierReviews } from '#backend/files/current.ts';
import type { EarlierReview } from '#backend/files/history.ts';
import { addressOf, asFile, listsOf } from '#backend/rules/files.ts';
import type { StagedType, ListedFile } from '#backend/rules/shapes.ts';
import { goesThroughStages, readRecord, userOf, type SavedStaged, type SavedRecord } from '#backend/files/read.ts';

const readIn = ({ db }: Now, { id, row: { place = '', folder } }: StoredRecord): SavedRecord | undefined => {
  const files = Kept.of(db, place);
  return readRecord(files, { id, place, files: [...files.places.keys()], folder }).value;
};

/** The folder of a record, or the file of a user. None for what an extension brings. */
export const placeOf = ({ db }: Now, { id, type, row }: StoredRecord): string | undefined =>
  row.place ?? (type === 'user' ? [...Kept.shared(db).places.keys()].find((place) => userOf(place) === id) : undefined);

/** The whole texts of a record: its description, and how an agent works. */
export function textsOf({ setup }: Now, { id, row: { about } }: StoredRecord) {
  const { instructions } = userWith(setup, id) ?? {};
  return { ...(about !== undefined && { about }), ...(instructions !== undefined && { instructions }) };
}

/** None for what isn't in a folder of its own, or can't be read. */
export const savedRecord = (now: Now, record: StoredRecord): SavedRecord | undefined =>
  record.row.place === undefined || record.type === undefined ? undefined : readIn(now, record);

/** A record with where it stands. */
export interface StagedHere extends Pick<Standing, 'history' | 'ever' | 'today'> {
  /** Every file it lists now. */
  readonly files: readonly ListedFile[];
  readonly saved: SavedStaged;
  readonly here: ExtensionHere;
  readonly type: StagedType;
  /** With its files as they were last seen, and as they were handed in. */
  readonly work: Standing['work'];
  readonly recorded: Standing['work'];
  readonly steps: NonNullable<Standing['now']>['steps'];
  readonly stages: NonNullable<Standing['now']>['whole']['stages'];
  /** The reviews of files that are no longer those of their step, oldest first. */
  readonly earlier: readonly EarlierReview[];
}

/**
 * The files that a record lists besides those of its steps. While nobody can say where it stands, such as after its extension
 * changed, those of its steps are among them, since its events still name them.
 */
export function filesBesideSteps(saved: SavedRecord, isPlanned: boolean): readonly ListedFile[] {
  if (!goesThroughStages(saved)) return saved.text.files.map(asFile);
  if (isPlanned) return [];
  // One file can be the evidence of several results
  const all = listsOf(currentStaged(undefined, saved, []).work).flatMap(({ files }) => files);
  return [...new Map(all.map((file) => [addressOf(file), file])).values()];
}

const kept = new WeakMap<Now, Map<string, StagedHere | undefined>>();

/** None while nobody can say where it stands. One answer can ask for it again and again. */
export function savedStaged(now: Now, record: StoredRecord): StagedHere | undefined {
  const all = kept.get(now) ?? new Map<string, StagedHere | undefined>();
  kept.set(now, all);
  if (!all.has(record.id)) all.set(record.id, workIn(now, record));
  return all.get(record.id);
}

function workIn(now: Now, record: StoredRecord): StagedHere | undefined {
  const saved = record.row.stages ? savedRecord(now, record) : undefined;
  if (!saved || !goesThroughStages(saved)) return undefined;
  const here = now.setup.extensionOf(saved.stagedType);
  const type = here.types.get(saved.stagedType);
  if (!type) return undefined;
  const { now: standing, problems: _, ...own } = standingOf(saved, { ...here, setup: now.setup }, now);
  if (!standing) return undefined;
  const earlier = earlierReviews(type, saved, now.setup.users);
  const { steps, whole } = standing;
  return {
    ...own,
    saved,
    here,
    type,
    files: listsOf(own.work).flatMap(({ files }) => files),
    steps,
    stages: whole.stages,
    earlier,
  };
}
