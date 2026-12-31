/** What was found out about the steps of a record, and what their reviewers said. */
import { filesBeside } from '#backend/cache/activity/beside.ts';
import { whoFrom } from '#backend/files/who.ts';
import { attachedTo } from '#backend/rules/files.ts';
import { revisionOf } from '#backend/rules/revision.ts';
import { resultsAbout, type StepWorkflow } from '#backend/rules/step.ts';
import type { GivenStatus, ListedFile, Result as Saved } from '#backend/rules/shapes.ts';
import { type Around, type Result, overriddenIn, resultOf } from './results.ts';
import type { StagedHere } from './saved.ts';
import type { Step } from './stages.ts';
import { whoIn } from './who.ts';

type Review = NonNullable<Step['review']>;

/** A status that somebody set as a reviewer. */
interface Reviewed extends GivenStatus {
  readonly to: Review['status'];
  readonly who: NonNullable<GivenStatus['who']>;
  readonly kind: NonNullable<GivenStatus['kind']>;
}
export const isReview = (status: GivenStatus | undefined): status is Reviewed =>
  status?.who !== undefined && status.kind !== undefined && (status.to === 'done' || status.to === 'needs changes');

export class Reviews {
  readonly #around: Around;
  readonly #own: StagedHere;
  readonly #all: readonly ListedFile[];

  constructor(own: StagedHere, around: Around) {
    this.#around = around;
    this.#own = own;
    this.#all = own.work.steps.flatMap(attachedTo);
  }

  get setup() {
    return this.#around.now.setup;
  }

  who = (saved: Parameters<typeof whoFrom>[0]): Review['who'] =>
    whoIn(this.#around.now, whoFrom(saved), this.#around.mentioned);

  results(results: readonly Saved[]): Result[] {
    const beside = filesBeside(results, this.#all, this.#own.ever);
    return results.map((one) => resultOf(one, [...beside, ...this.#all], this.#around));
  }

  review(one: Reviewed): Review {
    const { id, at, to, who, kind, note, given, evidence = [] } = one;
    return {
      id,
      ...(given && { revision: revisionOf(given) }),
      status: to,
      ...(note !== undefined && { note }),
      who: this.who(who),
      userType: kind,
      at,
      evidence: evidence.map((file) => this.#around.files.show(file, { isProof: true })),
      ...overriddenIn(one, this.#around),
    };
  }

  /** What the last reviewer of a step saw, or would have seen of the files that are In review. */
  seen(key: string): Saved[] {
    const step = this.#own.history.step(key);
    const { results = [], status } = step;
    if (status?.to === 'in review' && status.given) return resultsAbout(step, status.given);
    return results.filter(({ id }) => status?.results?.includes(id) === true);
  }

  /** What the reviewer of a step that needs changes saw, once it is no longer about what is there now. */
  left({ step: { status }, results }: StepWorkflow, key: string): Pick<Step, 'seen'> {
    const now = new Set(results.map(({ id }) => id));
    const seen = status?.to === 'needs changes' ? this.seen(key).filter(({ id }) => !now.has(id)) : [];
    return seen.length > 0 ? { seen: this.results(seen) } : {};
  }

  /** A review with the results its reviewer saw. */
  judged = (key: string, one: Reviewed): Step['earlier'][number] => {
    const { results = [] } = this.#own.history.step(key);
    return {
      review: this.review(one),
      results: this.results(results.filter(({ id }) => one.results?.includes(id) === true)),
    };
  };

  /** The reviews of a step besides the one it has now, the newest first, each with the results its reviewer saw. */
  earlier(key: string): Step['earlier'] {
    const { history } = this.#own;
    const { status } = history.step(key);
    return history
      .statuses(key)
      .filter(isReview)
      .filter(({ id }) => id !== status?.id)
      .toReversed()
      .map((one) => this.judged(key, one));
  }
}
