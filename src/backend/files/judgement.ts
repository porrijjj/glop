/** Everything found about one hand-in together with what it was built on, and the review that counts for it. */
import type { Report, Result } from '#backend/rules/shapes.ts';
import { type Known, Last, replacedBy } from './branches.ts';
import { asSeen, covered, type Found, hasEnded, isQuiet, isSigned, type Judged, type Seen } from './covering.ts';
import type { StagedEvent } from './events.ts';
import type { Happened } from './read.ts';
import type { Names } from './renamed.ts';
import { whoOf } from './who.ts';

type Event<What extends StagedEvent['what']> = Happened<Extract<StagedEvent, { what: What }>>;

type Review = NonNullable<Report['review']>;
/** Which validations it covers follows from the results its reviewer saw. */
type Verdict = Omit<Review, 'validations'>;
/** What a report says, without what it is about. */
export type Said = Pick<Report, 'results' | 'review'>;

/** What somebody found, whenever that was. */
type Saying = Omit<Result, 'at'>;
/** What a result is about. */
export const placeOf = ({ validation, file, where }: Saying) => JSON.stringify([validation, file, where]);
const wordsOf = (result: Saying) => {
  const { outcome, finding, evidence, data } = result;
  return JSON.stringify([placeOf(result), outcome, finding, evidence, data]);
};

/** Found again in the same words is no news. */
export const isSame = (one: Saying, other: Saying) => wordsOf(one) === wordsOf(other);

/** Whether whoever gave a review may give one. */
export type MayReview = (review: Pick<Review, 'who'>) => boolean;
type Saw = ReadonlySet<string>;
interface Listed extends Found {
  /** All about the same. */
  readonly last: Last<Found>;
}
interface Reviewed extends Judged {
  readonly verdict: Verdict;
  readonly saw: Saw;
}

interface Approval extends Pick<Verdict, 'evidence'> {
  readonly id: string;
  readonly results: readonly string[];
}

/** Two people who say the same have still given two reviews. */
const saidIn = ({ who, kind, verdict, finding, evidence, data }: Verdict) =>
  JSON.stringify([who.by, kind, verdict, finding, evidence, data]);
const isApproval = ({ verdict }: Verdict) => verdict === 'approved';
const isAlike = (one: Judged, other: Judged) => one.words === other.words;
const areAlike = (all: readonly Judged[], others: readonly Judged[]) =>
  all.every(({ words }, n) => words === others[n]?.words);

/** One of each that say the same. */
function once(all: Iterable<Known<Found>>): Known<Found>[] {
  const each = new Map<string, Known<Found>>();
  for (const one of all) if (!each.has(one.event.words)) each.set(one.event.words, one);
  return [...each.values()];
}

export function resultFrom({
  at,
  validation,
  file,
  where,
  outcome,
  finding,
  who,
  evidence,
  data,
}: Event<'validated'>): Result {
  return {
    at: at.toISOString(),
    validation,
    ...(file !== undefined && { file }),
    ...(where !== undefined && { where }),
    outcome,
    finding,
    ...(who && { who: whoOf(who) }),
    ...(evidence && { evidence }),
    ...(data && { data }),
  };
}

export function verdictFrom({
  at,
  who,
  user_type: type,
  verdict,
  finding,
  evidence,
  data,
  judged_by: judgedBy,
}: Event<'reviewed'>): Verdict {
  return {
    at: at.toISOString(),
    who: whoOf(who),
    kind: type,
    verdict,
    finding,
    ...(evidence && { evidence }),
    ...(data && { data }),
    ...(judgedBy && { judged_by: judgedBy }),
  };
}

export class Judgement {
  /** The hand-ins it was built on when this was first said, by their steps. */
  readonly builtOn: Readonly<Record<string, string>>;
  readonly #results = new Map<string, Listed>();
  /** By what they are about. The one of the last result is the last. */
  readonly #places = new Map<string, Last<Found>>();
  /** The results that count, until there is another. */
  #counting: readonly Known<Found>[] | undefined;
  #reviews: Reviewed[] = [];
  #lastReviews = new Last<Reviewed>(isAlike);

  constructor(builtOn: Readonly<Record<string, string>> = {}) {
    this.builtOn = builtOn;
  }

  /** `follows` are the results it takes the place of. One about something else stays. */
  validated(id: string, result: Result, follows: readonly string[]): void {
    const place = placeOf(result);
    const last = this.#places.get(place) ?? new Last<Found>(isAlike);
    const found = { id, follows, words: wordsOf(result), result };
    last.add({ ...found, follows: follows.filter((one) => (this.#results.get(one)?.last ?? last) === last) });
    this.#places.delete(place); // so that it becomes the last one
    this.#places.set(place, last);
    this.#results.set(id, { ...found, last });
    this.#counting = undefined;
  }

  /** `follows` are the reviews it takes the place of. */
  reviewed(id: string, verdict: Verdict, { saw, follows }: { readonly saw: Saw; readonly follows: readonly string[] }) {
    const review = { id, follows, words: saidIn(verdict), verdict, saw };
    this.#lastReviews.add(review);
    this.#reviews.push(review);
  }

  /** Those that the next one has to follow. */
  get lastReviews(): string[] {
    return this.#lastReviews.ends;
  }

  /** What the next result about the same has to follow. */
  lastAbout(result: Saying): string[] {
    return this.#places.get(placeOf(result))?.ends ?? [];
  }

  /**
   * The results that count. Two about the same thing came from two branches, and both do. Also two that say the same, since a
   * reviewer can have seen one of them and not the other.
   */
  get #last(): readonly Known<Found>[] {
    this.#counting ??= [...this.#places.values()].flatMap(({ standing }) => standing);
    return this.#counting;
  }

  /**
   * The reviews that count, the one to show last. Whoever asked for changes hasn't seen them made, so that is the only one
   * then. Approvals count together, each for what its reviewer saw, back to the last time somebody asked for changes. One
   * that nobody may give is only there to be refused, so it never stands in the way of another.
   */
  #reviewsOf(mayReview: MayReview): readonly Reviewed[] {
    const all = this.#lastReviews.standing.filter(
      ({ event: { verdict, saw } }) => isApproval(verdict) || !hasEnded(this.#last, this.#allSeen(saw)),
    );
    const others = all.filter(({ event }) => mayReview(event.verdict));
    const asked = others.findLast(({ event }) => !isApproval(event.verdict));
    if (asked || others.length === 0) return [asked ?? all[0] ?? []].flat().map(({ event }) => event);
    const found = new Set(others);
    for (const one of found) for (const other of replacedBy(one)) if (isApproval(other.event.verdict)) found.add(other);
    return [...found]
      .toSorted((one, other) => one.place - other.place)
      .flatMap(({ event }) => (mayReview(event.verdict) ? event : []));
  }

  /** What these reviewers saw together. */
  #seenIn = (reviews: readonly Reviewed[]): Seen => this.#allSeen(new Set(reviews.flatMap(({ saw }) => [...saw])));

  /** The results that count and no approval that does covers yet. */
  unsigned(mayReview: MayReview): string[] {
    const saw = this.#seenIn(this.#reviewsOf(mayReview).filter(({ verdict }) => isApproval(verdict)));
    return once(this.#last.filter((one) => !isSigned(one, saw))).map(({ event }) => event.id);
  }

  /** The approvals that count, each with those of the results that count it is the first to cover. */
  approvals(mayReview: MayReview): Approval[] {
    const all = this.#reviewsOf(mayReview).filter(({ verdict }) => isApproval(verdict));
    let left = once(this.#last);
    return all.map(({ id, verdict: { evidence } }, n) => {
      const saw = this.#seenIn(all.slice(0, n + 1));
      const own = left.filter((one) => isSigned(one, saw));
      left = left.filter((one) => !own.includes(one));
      return Object.assign({ id, results: own.map(({ event }) => event.id) }, evidence && { evidence });
    });
  }

  /** Lets it follow the names of the files. `isNow` says that it is about those the step has now. */
  rename(names: Names, isNow: boolean): void {
    const [before, reviews] = [[...this.#results.values()], this.#reviews];
    const results = before.map((one) => {
      const result = names.inResult(one.result, isNow);
      return { ...one, result, words: wordsOf(result) };
    });
    const verdicts = reviews.map((one) => {
      const verdict = names.inEvidence(one.verdict);
      return { ...one, verdict, words: saidIn(verdict) };
    });
    if (areAlike(results, before) && areAlike(verdicts, reviews)) return;
    // Under the new names others can say the same
    this.#places.clear();
    this.#results.clear();
    this.#reviews = [];
    this.#lastReviews = new Last<Reviewed>(isAlike);
    for (const { id, result, follows } of results) this.validated(id, result, follows);
    for (const { id, verdict, saw, follows } of verdicts) this.reviewed(id, verdict, { saw, follows });
  }

  /** What somebody saw who saw these. */
  seen(saw: Saw): Result[] {
    return this.#seen(this.#allSeen(saw)).map(({ event }) => event.result);
  }

  /** Whoever saw one that says the same has seen it. */
  #allSeen(saw: Saw): Seen {
    const own = [...saw].flatMap((id) => this.#results.get(id)?.last.get(id) ?? []);
    return new Set([...own, ...own.flatMap(({ twins }) => Array.from(twins))]);
  }

  #seen(saw: Seen): Known<Found>[] {
    return once(this.#last.flatMap((one) => asSeen(one, saw)));
  }

  /** The results that count, each with its ID. */
  get last(): { readonly id: string; readonly result: Result }[] {
    return once(this.#last).map(({ event: { id, result } }) => ({ id, result }));
  }

  /** The results that count, and the last review that does with its ID and what is covered by all that do. */
  said(mayReview: MayReview): {
    readonly report: Said & Pick<Report, 'unseen'>;
    readonly reviewed: string | undefined;
  } {
    const [last, reviews] = [this.#last, this.#reviewsOf(mayReview)];
    const [review, saw] = [reviews.at(-1), this.#seenIn(reviews)];
    const loud = last.filter((one) => !isQuiet(one, saw)).map(({ event }) => event.result.validation);
    const report = {
      results: once(last).map(({ event }) => event.result),
      ...(loud.length > 0 && { unseen: [...new Set(loud)] }),
      ...(review && { review: { ...review.verdict, validations: covered(last, (one) => isSigned(one, saw)) } }),
    };
    return { report, reviewed: review?.id };
  }

  /** Every review with its ID and the results its reviewer saw, or all but the one to show when this is known. */
  reviewsBut(mayReview: MayReview | undefined): { readonly id: string; readonly report: Required<Said> }[] {
    const shown = mayReview && this.#reviewsOf(mayReview).at(-1);
    const others = this.#reviews.filter((one) => one !== shown);
    return others.map(({ id, verdict, saw }) => {
      const all = this.#allSeen(saw);
      const seen = this.#seen(all);
      const review = { ...verdict, validations: covered(seen, (one) => all.has(one)) };
      return { id, report: { results: seen.map(({ event }) => event.result), review } };
    });
  }
}
