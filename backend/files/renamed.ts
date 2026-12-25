/** Lets what was said about a file follow it when somebody gives it another name. */
import { addressOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import { contentOf, isSameFile } from '#backend/rules/revision.ts';
import type { ListedFile, Result, Step } from '#backend/rules/shapes.ts';

type Files = Pick<Step, 'files' | 'attachments' | 'note'>;
type Origin = NonNullable<ListedFile['tools']>[number];

const filesOf = (step: Files): readonly ListedFile[] => handedIn({ stage: '', ...step });

/**
 * Whether these are the same files as before, at most with other names. Two files that swap their names are not, because
 * each name then shows something else.
 */
function isSameWork(before: Files, now: Files): boolean {
  const old = new Map(filesOf(before).map((file) => [addressOf(file), file]));
  return (
    contentOf(before) === contentOf(now) &&
    filesOf(now).every((file) => {
      const same = old.get(addressOf(file));
      return same === undefined || isSameFile(same, file);
    })
  );
}

/** With something else in place of each path in its sources and tools. */
export function withOrigins<Made extends Files>(files: Made, instead: (path: string) => string): Made {
  const origin = ({ path, license, ...rest }: Origin): Origin => ({
    ...rest,
    ...(path !== undefined && { path: instead(path) }),
    ...(license && { license: { ...license, ...(license.copy !== undefined && { copy: instead(license.copy) }) } }),
  });
  const said = <Of extends ListedFile>(file: Of): Of => ({
    ...file,
    ...(Array.isArray(file.sources) && { sources: file.sources.map(origin) }),
    ...(file.tools && { tools: file.tools.map(origin) }),
  });
  const { files: own, attachments } = files;
  return { ...files, ...(own && { files: own.map(said) }), ...(attachments && { attachments: attachments.map(said) }) };
}

/** Files as they were handed in, and with what their sources and tools were then in place of the names of those. Nothing when nobody knows them. */
export type Views = readonly Files[];

/** `known` has the fingerprints of all other files of the asset at that moment. */
export function viewsOf(files: Files, known: ReadonlyMap<string, string>): Views {
  const own = printsOf(files);
  return [files, withOrigins(files, (path) => own.get(path) ?? known.get(path) ?? path)];
}

/** The fingerprint of each file, by its path. */
export const printsOf = (files: Files): ReadonlyMap<string, string> =>
  new Map(
    withoutLinks(handedIn({ stage: '', ...files })).flatMap(({ path, sha256 }) =>
      sha256 === undefined ? [] : [[path, sha256]],
    ),
  );

/** Both in the first view in which they are the same work, if there is one. */
const asSameWork = (before: Views, now: Views): readonly [Files, Files] | undefined =>
  before
    .flatMap((files, n) => now.slice(n, n + 1).map((other) => [files, other] as const))
    .find(([files, other]) => isSameWork(files, other));

/** Whether these are the same files with the same names. */
function isExactly(before: Views, now: Views): boolean {
  const names = ([files = {}]: Views) => new Set(filesOf(files).map(addressOf));
  return names(before).symmetricDifference(names(now)).size === 0 && asSameWork(before, now) !== undefined;
}

/**
 * The first of some works that these files belong to, best one that had exactly them. Names that changed one after another can
 * come to files that nobody saw, so any other has to go with `all` that were handed in for it.
 */
export const sameAmong = <Of extends { readonly all: readonly Views[] }>(
  works: readonly Of[],
  now: Views,
): Of | undefined =>
  works.find(({ all }) => all.some((before) => isExactly(before, now))) ??
  works.find(({ all }) => all.length > 0 && all.every((before) => asSameWork(before, now) !== undefined));

/** The names files had and have in all steps of an asset. */
export class Names {
  readonly #next = new Map<string, string>();
  readonly #here = new Map<string, ReadonlySet<string>>();

  /** `now` is the same work as `before`. */
  renamed(...views: readonly [before: Views, now: Views]): void {
    const [before = {}, now = {}] = asSameWork(...views) ?? [];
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
