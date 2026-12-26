/** Lets what was said about a file follow it when somebody gives it another name. */
import { addressOf } from '#backend/rules/files.ts';
import { isSameFile } from '#backend/rules/revision.ts';
import type { ListedFile, Result } from '#backend/rules/shapes.ts';
import { asSameWork, type Files, filesOf, type Views } from './views.ts';

/** What each file is called now that is still there under another name. A new name belongs to only one of those before. */
export function renamedIn(before: readonly ListedFile[], now: readonly ListedFile[]): ReadonlyMap<string, string> {
  const [old, kept] = [new Set(before.map(addressOf)), new Set(now.map(addressOf))];
  const free = now.filter((file) => !old.has(addressOf(file)));
  const next = new Map<string, string>();
  for (const file of before) {
    if (kept.has(addressOf(file))) continue;
    const place = free.findIndex((other) => isSameFile(file, other));
    const [other] = place < 0 ? [] : free.splice(place, 1);
    if (other) next.set(addressOf(file), addressOf(other));
  }
  return next;
}

/** The names files had and have in all steps of an asset. */
export class Names {
  readonly #next = new Map<string, string>();
  readonly #here = new Map<string, ReadonlySet<string>>();
  #isNews = false;

  /** `now` is the same work as `before`. */
  renamed(...views: readonly [before: Views, now: Views]): void {
    const [before = {}, now = {}] = asSameWork(...views)?.map(({ files }) => files) ?? [];
    for (const [name, next] of renamedIn(filesOf(before), filesOf(now))) {
      this.#next.set(name, next);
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
