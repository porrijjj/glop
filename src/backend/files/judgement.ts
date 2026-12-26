/** Everything found about one hand-in together with what it was built on, and the review that counts for it. */
import type { Report, Result } from '#backend/rules/shapes.ts';
import type { AssetEvent } from './events.ts';
import type { Happened } from './read.ts';
import type { Names } from './renamed.ts';
import { whoOf } from './who.ts';

type Event<What extends AssetEvent['what']> = Happened<Extract<AssetEvent, { what: What }>>;

type Review = NonNullable<Report['review']>;
/** Which validations it covers follows from the results its reviewer saw. */
type Verdict = Omit<Review, 'validations'>;
/** What a report says, without what it is about. */
export type Said = Pick<Report, 'results' | 'review'>;

interface Found {
  /** The events that say this, in the same words. */
  readonly ids: Set<string>;
  result: Result;
  /** What it took the place of. */
  readonly follows: Set<Found>;
}

/** What a result is about. */
export const placeOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** Found again in the same words is no news. */
export const isSame = (one: Result, other: Result) => {
  const wordsOf = ({ outcome, finding, evidence, data }: Result) =>
    JSON.stringify([placeOf(one), outcome, finding, evidence, data]);
  return placeOf(one) === placeOf(other) && wordsOf(one) === wordsOf(other);
};

type Saw = ReadonlySet<string>;
const isSeen = ({ ids }: Found, saw: Saw) => !ids.isDisjointFrom(saw);

/** What somebody saw in its place, or nothing when that was not there yet. */
function asSeen(found: Found, saw: Saw): Found[] {
  const all = new Set([found]);
  // It also goes on with what is added here, each only once, however often branches were put together
  for (const one of all) if (!isSeen(one, saw)) for (const before of one.follows) all.add(before);
  return [...all].filter((one) => isSeen(one, saw));
}

/**
 * Whether a review has ended because another result took the place of one that its reviewer saw, no matter which of the two
 * came first. Nothing else decides this, and every event stays, so another answer here needs no other files.
 */
const hasEnded = (last: readonly Found[], saw: Saw) =>
  last.some((found) => !isSeen(found, saw) && asSeen(found, saw).length > 0);

/** The validations whose every result the reviewer saw. A result that is missing covers nothing. */
function covered(all: readonly Found[], saw: Saw): string[] {
  const unseen = new Set(all.filter((found) => !isSeen(found, saw)).map(({ result }) => result.validation));
  return [...new Set(all.map(({ result }) => result.validation))].filter((id) => !unseen.has(id));
}

export function resultFrom({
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
}: Event<'reviewed'>): Verdict {
  return {
    at: at.toISOString(),
    who: whoOf(who),
    kind: type,
    verdict,
    finding,
    ...(evidence && { evidence }),
    ...(data && { data }),
  };
}

interface Reviewed {
  readonly id: string;
  readonly verdict: Verdict;
  readonly saw: Saw;
  readonly isFollowed: boolean;
}

export class Judgement {
  readonly #known = new Map<string, Found>();
  /** Those that no other follows. Two about the same thing came from two branches, and both count. */
  #last: readonly Found[] = [];
  #reviews: readonly Reviewed[] = [];

  /** `follows` are the results it takes the place of. One about something else stays. */
  validated(id: string, result: Result, follows: readonly string[]): void {
    const before = new Set(
      follows.flatMap((one) => this.#known.get(one) ?? []).filter((one) => placeOf(one.result) === placeOf(result)),
    );
    const others = this.#last.filter((one) => !before.has(one));
    const same = this.#last.find((one) => isSame(one.result, result));
    const isNews = !same || this.#last.some((one) => one !== same && before.has(one));
    const found = isNews ? { ids: new Set<string>(), result, follows: before } : same;
    found.ids.add(id);
    this.#known.set(id, found);
    if (isNews) this.#last = [...others, found];
  }

  /** `follows` are the reviews it takes the place of. */
  reviewed(id: string, verdict: Verdict, { saw, follows }: { readonly saw: Saw; readonly follows: readonly string[] }) {
    const before = this.#reviews.map((one) => (follows.includes(one.id) ? { ...one, isFollowed: true } : one));
    this.#reviews = [...before, { id, verdict, saw, isFollowed: false }];
  }

  /** Those that the next one has to follow. */
  get lastReviews(): string[] {
    return this.#reviews.filter((one) => !one.isFollowed).map(({ id }) => id);
  }

  /** The last one that no other follows and that hasn't ended. Of several, whoever asked for changes hasn't seen them made. */
  get #counting(): Reviewed | undefined {
    const all = this.#reviews.filter(({ isFollowed, saw }) => !isFollowed && !hasEnded(this.#last, saw));
    return all.findLast(({ verdict }) => verdict.verdict === 'needs changes') ?? all.at(-1);
  }

  /** Lets it follow the names of the files. `isNow` says that it is about those the step has now. */
  rename(names: Names, isNow: boolean): void {
    for (const found of new Set(this.#known.values())) found.result = names.inResult(found.result, isNow);
    this.#reviews = this.#reviews.map((one) => ({ ...one, verdict: names.inEvidence(one.verdict) }));
  }

  /** What somebody saw who saw these. */
  seen(saw: Saw): Result[] {
    return this.#seen(saw).map(({ result }) => result);
  }

  #seen(saw: Saw): Found[] {
    return [...new Set(this.#last.flatMap((one) => asSeen(one, saw)))];
  }

  /** The results that count, each with the ID a next one there has to follow. */
  get last(): { readonly id: string; readonly result: Result }[] {
    return this.#last.flatMap(({ ids, result }) => [...ids].slice(-1).map((id) => ({ id, result })));
  }

  /** The results that count, and the review that does. */
  get said(): Said {
    const review = this.#counting;
    return {
      results: this.#last.map(({ result }) => result),
      ...(review && { review: { ...review.verdict, validations: covered(this.#last, review.saw) } }),
    };
  }

  /** Every review with its ID and the results its reviewer saw, or all but the one that counts. */
  reviewsBut(isShown: boolean): { readonly id: string; readonly report: Required<Said> }[] {
    const shown = isShown ? this.#counting : undefined;
    const others = this.#reviews.filter((one) => one !== shown);
    return others.map(({ id, verdict, saw }) => {
      const seen = this.#seen(saw);
      const review = { ...verdict, validations: covered(seen, saw) };
      return { id, report: { results: seen.map(({ result }) => result), review } };
    });
  }
}
