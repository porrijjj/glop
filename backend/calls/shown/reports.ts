/** What was found out about the steps of an asset, and what their reviewers said. */
import { filesBeside, rowsIn } from '#backend/cache/activity/beside.ts';
import { whoFrom } from '#backend/files/history.ts';
import { handedIn } from '#backend/rules/files.ts';
import type { ListedFile, Report, Result as Saved } from '#backend/rules/shapes.ts';
import type { Given } from '#calls/call.ts';
import type { review } from '#calls/shapes/activity.ts';
import { type Around, type Result, resultOf } from './results.ts';
import type { AssetHere } from './saved.ts';
import { whoIn } from './who.ts';

type Review = Given<typeof review>;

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
  results(report: Report, results: readonly Saved[], about: readonly ListedFile[]): Result[] {
    const beside = [...filesBeside(rowsIn({ ...report, results: [...results] }), [...this.#all, ...about]), ...about];
    return results.map((one) => resultOf(one, beside, this.#around));
  }

  review({ verdict, finding, who, at, evidence = [] }: NonNullable<Report['review']>): Review {
    return {
      verdict,
      finding,
      who: this.who(who),
      at,
      evidence: evidence.map((file) => this.#around.files.show(file, { isProof: true })),
    };
  }

  /** The last review of a step that isn't about the files it has now, with the results its reviewer saw. */
  earlier(key: string): { review: Review; results: Result[] } | undefined {
    const last = this.#own.earlier.findLast(({ step }) => step === key);
    const { review: saved } = last?.report ?? {};
    if (!last || !saved) return undefined;
    const { report, handIn } = last;
    const seen = report.results.filter(({ validation }) => saved.validations.includes(validation));
    const about = handIn ? [...handIn.files, ...(handIn.attachments ?? [])] : [];
    return { review: this.review(saved), results: this.results(report, seen, about) };
  }
}
