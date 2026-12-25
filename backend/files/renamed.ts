/** Lets what was said about a file follow it when somebody gives it another name. */
import { addressOf, handedIn } from '#backend/rules/files.ts';
import { contentOf, isSameFile } from '#backend/rules/revision.ts';
import type { ListedFile, Report, Result, Step } from '#backend/rules/shapes.ts';

type Files = Pick<Step, 'files' | 'attachments' | 'note'>;

const filesOf = (step: Files): readonly ListedFile[] => handedIn({ stage: '', ...step });

/**
 * Whether these are the same files as before, at most with other names. Two files that swap their names are not, because
 * each name then shows something else.
 */
export function isSameWork(before: Files, now: Files): boolean {
  const old = new Map(filesOf(before).map((file) => [addressOf(file), file]));
  return (
    contentOf(before) === contentOf(now) &&
    filesOf(now).every((file) => {
      const same = old.get(addressOf(file));
      return same === undefined || isSameFile(same, file);
    })
  );
}

/** The names files had and have in all steps of an asset. */
export class Names {
  readonly #next = new Map<string, string>();
  readonly #here = new Map<string, ReadonlySet<string>>();

  /** `now` is the same work as `before`. */
  renamed(before: Files, now: Files): void {
    const names = new Set(filesOf(before).map(addressOf));
    const free = filesOf(now).filter((file) => !names.has(addressOf(file)));
    const kept = new Set(filesOf(now).map(addressOf));
    for (const file of filesOf(before)) {
      if (kept.has(addressOf(file))) continue;
      const place = free.findIndex((other) => isSameFile(file, other));
      const [next] = place < 0 ? [] : free.splice(place, 1);
      if (next) this.#next.set(addressOf(file), addressOf(next));
    }
  }

  /** Says which files a step has now. */
  here(step: string, files: Files): void {
    this.#here.set(step, new Set(filesOf(files).map(addressOf)));
  }

  /** What a file is called now. A name that some file still has, or has again, means that file. */
  #now(name: string): string {
    const seen = new Set<string>();
    let now = name;
    while (!seen.has(now) && ![...this.#here.values()].some((names) => names.has(now))) {
      seen.add(now);
      now = this.#next.get(now) ?? now;
    }
    return now;
  }

  /** Evidence can be compared with files of other steps too. */
  inEvidence = <Of extends Pick<Result, 'evidence'>>(row: Of): Of =>
    row.evidence
      ? {
          ...row,
          evidence: row.evidence.map((one) =>
            one.against === undefined ? one : { ...one, against: this.#now(one.against) },
          ),
        }
      : row;

  /** `isNow` says that this is about the files the step has now. */
  inResult(result: Result, isNow: boolean): Result {
    const { file } = result;
    return this.inEvidence(isNow && file !== undefined ? { ...result, file: this.#now(file) } : result);
  }

  inReport({ review, ...report }: Report, isNow: boolean): Report {
    return {
      ...report,
      results: report.results.map((one) => this.inResult(one, isNow)),
      ...(review && { review: this.inEvidence(review) }),
    };
  }
}
