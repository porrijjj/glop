/** Compares what a converted record says now with what the old files said. */
import { isDeepStrictEqual } from 'node:util';
import { assetNow, History, taskNow } from '#backend/files/history.ts';
import type { SavedAsset, SavedTask } from '#backend/files/read.ts';
import { assetId, type People, taskId } from './names.ts';
import type { EarlierReview, OldAsset, OldStep, OldTask } from './old.ts';

type Row = Readonly<Record<string, unknown>>;

const isRow = (value: unknown): value is Row => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Without empty lists, and without the times, which only move by a few milliseconds to say what came first. */
function bare(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(bare);
  if (!isRow(value)) return value;
  const rows = Object.entries(value).filter(
    ([key, one]) =>
      key !== 'at' && !(Array.isArray(one) && one.length === 0) && !(isRow(one) && Object.keys(one).length === 0),
  );
  return Object.fromEntries(rows.map(([key, one]) => [key, bare(one)]));
}

const byText = <Of>(rows: readonly Of[] | undefined, text: (row: Of) => unknown) =>
  (rows ?? []).toSorted((a, b) => (JSON.stringify(text(a)) < JSON.stringify(text(b)) ? -1 : 1));

const named = (people: People, value: unknown): unknown => {
  if (Array.isArray(value)) return value.map((one) => named(people, one));
  if (!isRow(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, one]) => [
      key,
      key === 'by' && typeof one === 'string' ? people.called(one) : named(people, one),
    ]),
  );
};

const reportOf = (report: OldStep['report']) =>
  report && {
    ...report,
    results: byText(report.results, (one) => [one.validation, one.file, one.where]),
    review: report.review && { ...report.review, validations: report.review.validations.toSorted() },
  };

const asset = (one: OldAsset) =>
  bare({
    ...one,
    parts: byText(one.parts, (part) => part.id),
    steps: byText(
      one.steps.map((step) => ({
        ...step,
        live: step.live?.map((file) => (typeof file === 'string' ? { path: file } : file)),
        report: reportOf(step.report),
      })),
      (step) => [step.part ?? null, step.stage],
    ),
  });

const reviews = (rows: readonly { readonly step: string; readonly report: EarlierReview['report'] }[]) =>
  byText(rows, (row) => [row.step, row.report.review?.finding, row.report.revision]).map(({ step, report }) =>
    bare({ step, report: reportOf(report) }),
  );

const keyOf = ({ part, stage }: Row) => (typeof part === 'string' ? `${part}.${String(stage)}` : String(stage));

/** The fields that say something else now, or none. For steps it is which of them. */
function differing(before: unknown, after: unknown): string[] {
  if (!isRow(before) || !isRow(after)) return isDeepStrictEqual(before, after) ? [] : ['everything'];
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => !isDeepStrictEqual(before[key], after[key]))
    .flatMap((key) => (key === 'steps' ? stepsDiffering(before[key], after[key]) : [key]));
}

function stepsDiffering(before: unknown, after: unknown): string[] {
  const [old, now] = [before, after].map((rows) => (Array.isArray(rows) ? rows.filter(isRow) : []));
  const keys = new Set([...(old ?? []), ...(now ?? [])].map(keyOf));
  const at = (rows: readonly Row[] | undefined, key: string) => rows?.find((row) => keyOf(row) === key);
  return [...keys].filter((key) => !isDeepStrictEqual(at(old, key), at(now, key))).map((key) => `step ${key}`);
}

/** Correcting the file may not help, so it says so. */
const unforeseen = (fields: readonly string[]): string[] =>
  fields.length === 0
    ? []
    : [
        `${fields.join(', ')} would say something else, and the conversion doesn't know why. It has to learn this first`,
      ];

/** `null` and a missing field are the same to JSON. */
const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

export function assetDiffers(
  before: OldAsset,
  earlier: readonly EarlierReview[],
  saved: SavedAsset,
  people: People,
): string[] {
  const history = new History(saved.events);
  const { fork } = before;
  const expected = {
    ...before,
    id: saved.id,
    ...(fork && { fork: { ...fork, origin: { ...fork.origin, id: assetId(`${before.area}.${fork.origin.id}`) } } }),
  };
  const found = differing(plain(named(people, asset(expected))), plain(asset(assetNow(saved, history))));
  const kept = isDeepStrictEqual(plain(named(people, reviews(earlier))), plain(reviews(history.earlierReviews())));
  return unforeseen(kept ? found : [...found, 'reviews']);
}

/** Its files have moved, so only how many there are is compared. */
export function taskDiffers(before: OldTask, saved: SavedTask, people: People): string[] {
  const { assets: _, epic, assignee, mentions, files, requested_by: asker, ...rest } = before;
  const now = taskNow(saved);
  const found = differing(
    plain(
      bare({
        ...rest,
        requested_by: people.called(asker),
        ...(epic !== undefined && { epic: taskId(epic) }),
        ...(assignee !== undefined && { assignee: people.called(assignee) }),
        mentions: mentions?.map(assetId),
        files: files?.length ?? 0,
      }),
    ),
    plain(bare(now && { ...now, files: now.files?.length ?? 0 })),
  );
  return unforeseen(found);
}
