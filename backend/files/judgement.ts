/** Everything found about one revision of a hand-in, and the review that counts for it. */
import type { Report, Result } from '#backend/rules/shapes.ts';
import type { Names } from './renamed.ts';

type Review = NonNullable<Report['review']>;
/** Which validations it covers follows from the results its reviewer saw. */
export type Verdict = Omit<Review, 'validations'>;

interface Found {
  /** The events that say this, in the same words. */
  readonly ids: readonly string[];
  readonly result: Result;
  /** What it took the place of. */
  readonly before: Found | undefined;
}

/** What a result is about. A report holds one for each. */
const placeOf = ({ validation, file, where }: Result) => JSON.stringify([validation, file, where]);

/** Found again in the same words is no news. */
const isNews = (before: Result, now: Result) =>
  JSON.stringify([before.outcome, before.finding, before.evidence, before.data]) !==
  JSON.stringify([now.outcome, now.finding, now.evidence, now.data]);

type Saw = ReadonlySet<string>;
const isSeen = ({ ids }: Found, saw: Saw) => ids.some((id) => saw.has(id));

/** What somebody saw in its place, or nothing when that was not there yet. */
const asSeen = (found: Found, saw: Saw): Found | undefined => {
  let one: Found | undefined = found;
  while (one && !isSeen(one, saw)) one = one.before;
  return one;
};

/**
 * Whether a review has ended because another result took the place of one that its reviewer saw, no matter which of the two
 * came first. Nothing else decides this, and every event stays, so another answer here needs no other files.
 */
const hasEnded = (all: readonly Found[], saw: Saw) =>
  all.some((found) => !isSeen(found, saw) && asSeen(found, saw) !== undefined);

/** The validations whose every result the reviewer saw. A result that is missing covers nothing. */
function covered(all: readonly Found[], saw: Saw): string[] {
  const unseen = new Set(all.filter((found) => !isSeen(found, saw)).map(({ result }) => result.validation));
  return [...new Set(all.map(({ result }) => result.validation))].filter((id) => !unseen.has(id));
}

export class Judgement {
  readonly #revision: string;
  #found: readonly Found[] = [];
  #review: { readonly verdict: Verdict; readonly saw: Saw } | undefined;
  /** Every review that no longer counts, with the results its reviewer saw. */
  readonly ended: Report[] = [];

  constructor(revision: string) {
    this.#revision = revision;
  }

  validated(id: string, result: Result): void {
    const before = this.#found.find((one) => placeOf(one.result) === placeOf(result));
    if (before && !isNews(before.result, result)) this.#replace(before, { ...before, ids: [...before.ids, id] });
    else if (before) {
      if (this.#review && isSeen(before, this.#review.saw)) this.#end();
      this.#replace(before, { ids: [id], result, before });
    } else this.#found = [...this.#found, { ids: [id], result, before }];
  }

  reviewed(verdict: Verdict, saw: Saw): void {
    this.#end();
    this.#review = { verdict, saw };
    if (hasEnded(this.#found, saw)) this.#end();
  }

  /** Lets it follow the names of the files. `isNow` says that it is about those the step has now. */
  rename(names: Names, isNow: boolean): void {
    this.#found = this.#found.map((one) => ({ ...one, result: names.inResult(one.result, isNow) }));
    if (this.#review) this.#review = { ...this.#review, verdict: names.inEvidence(this.#review.verdict) };
  }

  /** What somebody saw who saw these. */
  seen(saw: Saw): Result[] {
    return this.#found.flatMap((one) => asSeen(one, saw)?.result ?? []);
  }

  get report(): Report {
    return this.#report(this.#found);
  }

  #replace(before: Found, now: Found): void {
    this.#found = this.#found.map((one) => (one === before ? now : one));
  }

  #end(): void {
    if (!this.#review) return;
    const { saw } = this.#review;
    this.ended.push(this.#report(this.#found.map((one) => asSeen(one, saw) ?? one)));
    this.#review = undefined;
  }

  #report(all: readonly Found[]): Report {
    const review = this.#review && { ...this.#review.verdict, validations: covered(all, this.#review.saw) };
    return { revision: this.#revision, results: all.map((one) => one.result), ...(review && { review }) };
  }
}
