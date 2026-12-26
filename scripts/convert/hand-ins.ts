/** Finds out what a step had handed in over time. Its log only has fingerprints, and its reviews have the files they saw. */
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { AssetEvent } from '#backend/files/events.ts';
import { allWithOrigins } from '#backend/files/views.ts';
import { contentOf } from '#backend/rules/revision.ts';
import { eventId, type People } from './names.ts';
import type { EarlierReview, Line, OldStep } from './old.ts';

type Event = Extract<AssetEvent, { what: 'handed in' }>;
type Files = Pick<Event, 'files' | 'attachments'>;
type Handed = Files & { readonly note?: string };

export interface HandIn {
  readonly id: string;
  at: number;
  readonly who: NonNullable<Line['who']> | undefined;
  /** None when nobody knows them any more. */
  readonly handed: Handed | undefined;
}

type Draft = { -readonly [Key in keyof HandIn]: HandIn[Key] } & { readonly print: string };

/** The short fingerprint the log gives the files of a step. */
function printOf({ files, attachments = [] }: Files): string {
  const listed = (rows: Files['files'], mark = '') =>
    rows
      .map((file) => mark + ('link' in file ? file.link + (file.name ?? '') : file.path + file.sha256))
      .toSorted((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  const all = [...listed(files), ...listed(attachments, 'attachment ')].join('');
  return createHash('sha256').update(all).digest('hex').slice(0, 12);
}

const filesOf = ({ files, attachments }: Reported): Files | undefined =>
  files && ({ files, ...(attachments && { attachments }) } as Files);

/** Each time the log saw a step with other files than before. Only a line about In review names who handed in. */
function seenIn(log: readonly Line[], key: string): Draft[] {
  const all = log.flatMap(({ at, of, to, files, who }) => {
    const print = of === undefined && typeof files === 'object' ? files[key] : of === key ? files : undefined;
    const maker = to === 'in review' ? who : undefined;
    return typeof print === 'string'
      ? [{ id: '', at: Date.parse(at), print, who: maker, handed: undefined } satisfies Draft]
      : [];
  });
  return all.filter((one, n) => one.print !== all[n - 1]?.print);
}

type Reported = Pick<EarlierReview, 'files' | 'attachments'> & { readonly report?: EarlierReview['report'] };

/**
 * The reviews after which somebody handed in the same files once more, whether the log saw that or not. Only handing in
 * takes results away from a report.
 */
function endedIn(reviews: readonly EarlierReview[], step: OldStep | undefined): ReadonlySet<EarlierReview> {
  const all: readonly Reported[] = [...reviews, ...(step ? [step] : [])];
  return new Set(
    reviews.filter((one, n) => {
      const next = all.slice(n + 1).find((other) => isDeepStrictEqual(filesOf(other), filesOf(one)));
      if (!next?.report) return next !== undefined;
      const left = new Set(next.report.results.map(placeOf));
      return next.report.revision === one.report.revision && one.report.results.some((row) => !left.has(placeOf(row)));
    }),
  );
}
const placeOf = ({ validation, file, where }: EarlierReview['report']['results'][number]) =>
  JSON.stringify([validation, file, where]);

export const timeOf = ({ report }: { readonly report?: EarlierReview['report'] }): number =>
  Date.parse(report?.review?.at ?? '');

export interface Known {
  readonly step: OldStep | undefined;
  /** Its earlier reviews. */
  readonly reviews: readonly EarlierReview[];
  readonly log: readonly Line[];
  /** The last moment something is known about the asset. */
  readonly last: number;
}

export class HandIns {
  /** Oldest first. */
  readonly all: readonly HandIn[];
  /** The one the step has now. */
  readonly now: HandIn | undefined;
  readonly #key: string;
  readonly #reviewed: ReadonlyMap<EarlierReview, HandIn>;

  constructor(record: string, key: string, { step, reviews, log, last }: Known) {
    this.#key = key;
    const seen = seenIn(log, key);
    const inOrder = reviews.toSorted((a, b) => timeOf(a) - timeOf(b));
    const ended = endedIn(inOrder, step);
    const before = [...ended].findLast((one) => step !== undefined && isDeepStrictEqual(filesOf(one), filesOf(step)));
    const now = step && this.#nowOf(step, seen, last, before ? timeOf(before) : -Infinity);
    const all = new Set(seen);
    const over = new Set<Draft>();
    const reviewed = new Map<EarlierReview, Draft>();
    for (const review of inOrder) {
      const files = filesOf(review);
      if (!files) continue;
      const others = [...all]
        .filter((one) => !over.has(one) && (one !== now || !before || timeOf(review) > timeOf(before)))
        .toSorted((a, b) => a.at - b.at);
      const own = about(others, files, timeOf(review));
      if (ended.has(review)) over.add(own);
      own.handed ??= files;
      own.at = Math.min(own.at, timeOf(review) - 1); // the log can have noticed it later, or began later
      all.add(own);
      reviewed.set(review, own);
    }
    if (now) {
      const [own, others] = [true, false].map((is) => reviews.filter((one) => (reviewed.get(one) === now) === is));
      const earliest = Math.max(...[...all].map(({ at }) => at), ...(others ?? []).map(timeOf));
      const after = [...(own ?? []), ...(step.report?.review ? [step] : [])].map((one) => timeOf(one) - 1);
      now.at = Math.min(earliest, ...after);
    }
    this.now = now;
    this.#reviewed = reviewed;
    this.all = [...all]
      .toSorted((a, b) => Number(a === now) - Number(b === now) || a.at - b.at)
      .map((one, n) => Object.assign(one, { id: eventId(record, key, 'hand-in', String(n)) }));
  }

  /** What a step has now, which is the last that the log saw or something newer. What it saw `before` this is older. */
  #nowOf(step: OldStep, seen: Draft[], last: number, before: number): Draft | undefined {
    const files = filesOf(step);
    if (!files) return undefined;
    const print = printOf(files);
    const isSeen = seen.at(-1)?.print === print && (seen.at(-1)?.at ?? 0) > before;
    if (!isSeen) seen.push({ id: '', at: last, print, who: undefined, handed: undefined });
    const now = seen.at(-1);
    return now && Object.assign(now, { who: step.maker, handed: { ...files, ...noteOf(step) } });
  }

  /** Those whose files nobody knows stay out, but what was said about them names them. */
  events = (people: People): { readonly id: string; readonly at: number; readonly event: Event }[] => {
    const known = this.all.flatMap(({ id, at, who, handed }) => (who && handed ? [{ id, at, who, handed }] : []));
    const seen = new Set<string>();
    return known.map(({ id, at, who, handed }, n) => {
      const { files, attachments, note } = handed;
      const before = known[n - 1];
      const held = contentOf(allWithOrigins(handed, () => ''));
      // The old version took every hand-in for a new one, so it also follows one that nobody has, which keeps them apart
      const between = seen.has(held) ? [eventId(id, 'before')] : [];
      seen.add(held);
      const event: Event = {
        what: 'handed in',
        who: people.who(who),
        step: this.#key,
        ...(before && { follows: [before.id, ...between] }),
        files,
        ...(attachments && { attachments }),
        ...(note !== undefined && { note }),
      };
      return { id, at, event };
    });
  };

  /** What an earlier review is about. */
  of = (review: EarlierReview): HandIn | undefined => this.#reviewed.get(review);

  /** What was there at some moment. */
  at = (at: number): HandIn | undefined => this.all.findLast((one) => one.at <= at);

  /** Something from this moment is about this one, so it and those before it are older, whenever the log noticed them. */
  known(id: string, at: number): void {
    const last = this.all.findIndex((one) => one.id === id);
    for (const one of this.all.slice(0, last + 1)) one.at = Math.min(one.at, at - 1);
  }
}

const noteOf = ({ note }: OldStep) => note !== undefined && { note };

/** The last of these before a review that can have its files, or else the first after it, or else one that the log never saw. */
function about(all: readonly Draft[], files: Files, at: number): Draft {
  const print = printOf(files);
  const same = all.filter((one) => one.print === print);
  const fits = same.filter(({ handed }) => {
    const { note: _, ...known }: Handed = handed ?? files;
    return isDeepStrictEqual(known, files);
  });
  return (
    fits.findLast((one) => one.at <= at) ??
    fits[0] ?? { id: '', at, print, who: same.find((one) => one.who)?.who, handed: undefined }
  );
}
