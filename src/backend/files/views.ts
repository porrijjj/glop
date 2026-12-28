/** Finds out whether somebody hands in the same files as before, perhaps with other names. */
import { addressOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import { contentOf, isSameFile } from '#backend/rules/revision.ts';
import type { ListedFile, Step } from '#backend/rules/shapes.ts';

export type Files = Pick<Step, 'files' | 'attachments' | 'note'>;
type Origin = NonNullable<ListedFile['tools']>[number];

export const filesOf = (step: Files): readonly ListedFile[] => handedIn({ stage: '', ...step });

/** Files with their fingerprint, which takes long to work out and is asked for with every later hand-in. */
interface View {
  readonly files: Files;
  readonly content: string;
}
const viewOf = (files: Files): View => ({ files, content: contentOf(files) });

/**
 * Whether these are the same files as before, at most with other names. Two files that swap their names are not, because
 * each name then shows something else.
 */
function isSameWork(before: View, now: View): boolean {
  if (before.content !== now.content) return false;
  const old = new Map(filesOf(before.files).map((file) => [addressOf(file), file]));
  return filesOf(now.files).every((file) => {
    const same = old.get(addressOf(file));
    return same === undefined || isSameFile(same, file);
  });
}

/** A file with something else in place of each path in its sources and tools. */
export function withOrigins<Of extends ListedFile>(file: Of, instead: (path: string) => string): Of {
  const origin = ({ path, license, ...rest }: Origin): Origin => ({
    ...rest,
    ...(path !== undefined && { path: instead(path) }),
    ...(license && { license: { ...license, ...(license.copy !== undefined && { copy: instead(license.copy) }) } }),
  });
  return {
    ...file,
    ...(Array.isArray(file.sources) && { sources: file.sources.map(origin) }),
    ...(file.tools && { tools: file.tools.map(origin) }),
  };
}

/** The same for all files of a step. */
export function allWithOrigins<Made extends Files>(files: Made, instead: (path: string) => string): Made {
  const said = <Of extends ListedFile>(file: Of) => withOrigins(file, instead);
  const { files: own, attachments } = files;
  return { ...files, ...(own && { files: own.map(said) }), ...(attachments && { attachments: attachments.map(said) }) };
}

/** Files as they were handed in, and with what their sources and tools were then in place of the names of those. Nothing when nobody knows them. */
export type Views = readonly View[];

/** `known` has the fingerprints of all other files of the record at that moment. */
export function viewsOf(files: Files, known: ReadonlyMap<string, string>): Views {
  const own = printsOf(files);
  return [files, allWithOrigins(files, (path) => own.get(path) ?? known.get(path) ?? path)].map(viewOf);
}

/** The fingerprint of each file, by its path. */
export const printsOf = (files: Files): ReadonlyMap<string, string> =>
  new Map(
    withoutLinks(handedIn({ stage: '', ...files })).flatMap(({ path, sha256 }) =>
      sha256 === undefined ? [] : [[path, sha256]],
    ),
  );

/** Both in the first view in which they are the same work, if there is one. */
export const asSameWork = (before: Views, now: Views): readonly [View, View] | undefined =>
  before
    .flatMap((view, n) => now.slice(n, n + 1).map((other) => [view, other] as const))
    .find(([view, other]) => isSameWork(view, other));

/** Whether these are the same files with the same names. */
export function isExactly(before: Views, now: Views): boolean {
  const names = ([view]: Views) => new Set(filesOf(view?.files ?? {}).map(addressOf));
  return names(before).symmetricDifference(names(now)).size === 0 && asSameWork(before, now) !== undefined;
}
