/** Lets what was said about a file follow it when somebody gives it another name. */
import { addressOf } from '#backend/rules/files.ts';
import { isSameFile } from '#backend/rules/revision.ts';
import type { Result } from '#backend/rules/shapes.ts';
import { asSameWork, type Files, filesOf, type Views } from './views.ts';

/** The names files had and have in all steps of an asset. */
export class Names {
  readonly #next = new Map<string, string>();
  readonly #here = new Map<string, ReadonlySet<string>>();
  #isNews = false;

  /** `now` is the same work as `before`. */
  renamed(...views: readonly [before: Views, now: Views]): void {
    const [before = {}, now = {}] = asSameWork(...views)?.map(({ files }) => files) ?? [];
    const names = new Set(filesOf(before).map(addressOf));
    const free = filesOf(now).filter((file) => !names.has(addressOf(file)));
    const kept = new Set(filesOf(now).map(addressOf));
    for (const file of filesOf(before)) {
      if (kept.has(addressOf(file))) continue;
      const place = free.findIndex((other) => isSameFile(file, other));
      const [next] = place < 0 ? [] : free.splice(place, 1);
      if (!next) continue;
      this.#next.set(addressOf(file), addressOf(next));
      this.#isNews = true;
    }
  }

  /** Says which files a step has now. */
  here(step: string, files: Files): void {
    const before = this.#here.get(step) ?? new Set();
    const now = new Set(filesOf(files).map(addressOf));
    this.#here.set(step, now);
    // Any other name means the same as before, wherever it is
    if ([...now.symmetricDifference(before)].some((name) => this.#next.has(name))) this.#isNews = true;
  }

  /** Whether a name means another file than when somebody last asked this. */
  saysNews(): boolean {
    const isNews = this.#isNews;
    this.#isNews = false;
    return isNews;
  }

  /** What a file is called now. A name that some file still has, or has again, means that file. */
  now = (name: string): string => {
    const seen = new Set<string>();
    let now = name;
    while (!seen.has(now) && ![...this.#here.values()].some((names) => names.has(now))) {
      seen.add(now);
      now = this.#next.get(now) ?? now;
    }
    return now;
  };

  /** Evidence can be compared with files of other steps too. */
  inEvidence = <Of extends Pick<Result, 'evidence'>>(row: Of): Of =>
    row.evidence
      ? {
          ...row,
          evidence: row.evidence.map((one) =>
            one.against === undefined ? one : { ...one, against: this.now(one.against) },
          ),
        }
      : row;

  /** `isNow` says that this is about the files the step has now. */
  inResult(result: Result, isNow: boolean): Result {
    const { file } = result;
    return this.inEvidence(isNow && file !== undefined ? { ...result, file: this.now(file) } : result);
  }
}
