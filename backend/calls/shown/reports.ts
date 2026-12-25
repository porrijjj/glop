/** What was found out about the steps of an asset, and what their reviewers said. */
import { filesBeside, rowsIn } from '#backend/cache/activity/beside.ts';
import { revisionOf } from '#backend/files/current.ts';
import { whoFrom } from '#backend/files/who.ts';
import { handedIn } from '#backend/rules/files.ts';
import type { ListedFile, Report, Result as Saved } from '#backend/rules/shapes.ts';
import { type Around, type Result, resultOf } from './results.ts';
import type { AssetHere } from './saved.ts';
import type { Step } from './stages.ts';
import { whoIn } from './who.ts';

type Review = NonNullable<Step['review']>;

export class Reports {
  readonly #around: Around;
  readonly #own: AssetHere;
  /** Everything handed in, as it was then. */
  readonly #all: readonly ListedFile[];

  constructor(own: AssetHere, around: Around) {
    this.#around = around;
    this.#own = own;
    this.#all = own.recorded.steps.flatMap(handedIn);
  }

  who = (saved: Parameters<typeof whoFrom>[0]): Review['who'] =>
    whoIn(this.#around.now, whoFrom(saved), this.#around.mentioned);

  /** `about` are the files of the step then. */
  results(
    report: Pick<Report, 'results' | 'review'>,
    results: readonly Saved[],
    about: readonly ListedFile[],
  ): Result[] {
    const rows = rowsIn({ ...report, results: [...results] });
    const beside = [...filesBeside(rows, [...this.#all, ...about], this.#own.ever), ...about];
    return results.map((one) => resultOf(one, beside, this.#around));
  }

  /** What a review of a step was about. */
  #revisionOf(key: string, at: string): string | undefined {
    const { saved, here } = this.#own;
    for (const event of saved.events)
      if (event.what === 'reviewed' && event.step === key && event.at.toISOString() === at)
        return revisionOf(here.area, saved, event);
    return undefined;
  }

  review(key: string, { verdict, finding, who, kind, at, evidence = [] }: NonNullable<Report['review']>): Review {
    const revision = this.#revisionOf(key, at);
    return {
      ...(revision !== undefined && { revision }),
      verdict,
      finding,
      who: this.who(who),
      userType: kind,
      at,
      evidence: evidence.map((file) => this.#around.files.show(file, { isProof: true })),
    };
  }

  /** The reviews of a step besides the one it has now, the newest first, each with the results its reviewer saw. */
  earlier(key: string): Step['earlier'] {
    const own = this.#own.earlier.filter(({ step }) => step === key).toReversed();
    return own.map(({ report, handIn }) => {
      const about = handIn ? [...handIn.files, ...(handIn.attachments ?? [])] : [];
      const said = { review: this.review(key, report.review), results: this.results(report, report.results, about) };
      return Object.assign(said, handIn && { handIn: handIn.id });
    });
  }
}
