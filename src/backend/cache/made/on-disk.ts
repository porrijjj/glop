/** Compares a record with its files as they are now. */
import type { Media } from '#backend/cache/media.ts';
import { type Found, isStill } from '#backend/rules/disk.ts';
import { attachedTo, listedBy, withoutLinks } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import type { FileOfStep, StagedWork, Step } from '#backend/rules/shapes.ts';

/** What is known about each file, by its path in the folder of the record. */
export type OnDisk = ReadonlyMap<string, Found>;

/** The place of a file of a record, from the folder of the project. A path that starts with `/` says that itself. */
export function placeIn(folder: string, path: string): string {
  if (path.startsWith('/')) return path.slice(1);
  return folder === '' ? path : `${folder}/${path}`;
}

/** Everything there is to know about the files a record lists, and all that show what somebody found. */
export function lookFor({ steps }: StagedWork, folder: string, media: Pick<Media, 'look'>): OnDisk {
  const listed = steps.flatMap((step) => listedBy(step));
  const paths = new Set([...withoutLinks(listed).map(({ path }) => path), ...listed.flatMap(licenseCopies)]);
  return new Map(
    [...paths].flatMap((path) => {
      const file = media.look(placeIn(folder, path));
      return file ? [[path, file] as const] : [];
    }),
  );
}

interface FilesNow {
  /** None while nobody knows where they are. */
  readonly found?: OnDisk;
  /** What keeps somebody from opening one, such as another program. */
  readonly closed?: Invalid['problems'];
}

export function filesNow(work: StagedWork, folder: string | undefined, media: Pick<Media, 'look'>): FilesNow {
  if (folder === undefined) return {};
  try {
    return { found: lookFor(work, folder, media) };
  } catch (error) {
    if (error instanceof Invalid) return { closed: error.problems };
    throw error;
  }
}

/** With what is in each file now. One that is gone keeps what it had, and one is the same whichever way Git ends its lines. */
export function asOnDisk(work: StagedWork, found: OnDisk): StagedWork {
  const now = (file: FileOfStep): FileOfStep => {
    const seen = 'path' in file ? found.get(file.path) : undefined;
    return !seen || ('path' in file && isStill(seen, file.sha256)) ? file : { ...file, sha256: seen.sha256 };
  };
  const steps = work.steps.map(({ files, supporting, ...step }) =>
    Object.assign(step, files && { files: files.map(now) }, supporting && { supporting: supporting.map(now) }),
  );
  return { ...work, steps };
}

/** Those of the files of a step that are gone. */
export const goneFrom = (step: Pick<Step, 'files' | 'supporting'>, found: Pick<OnDisk, 'has'>): string[] =>
  withoutLinks(attachedTo(step)).flatMap(({ path }) => (found.has(path) ? [] : [path]));

const NO_FOLDER =
  'Could not locate the folder of this record. Ensure glopper.json is in only one folder, or run glopper new-id on a copied folder';

/** For a record with stages without a folder. `shut` says which ones can be it and can't be opened, so nobody knows that it is gone. */
export function lostProblems({ steps }: StagedWork, shut: readonly string[] = []): readonly string[] {
  if (!steps.some((step) => withoutLinks(attachedTo(step)).length > 0)) return [];
  return shut.length > 0 ? shut : [NO_FOLDER];
}
