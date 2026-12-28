/** Compares a record with its files as they are now. */
import type { Media } from '#backend/cache/media.ts';
import { fileProblems, type Found } from '#backend/rules/disk.ts';
import { evidenceOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import { withMissing } from '#backend/rules/plan.ts';
import type { StagedWork, StagedType } from '#backend/rules/shapes.ts';

/** What is known about each file, by its path in the folder of the record. */
export type OnDisk = ReadonlyMap<string, Found>;

/** The place of a file of a record, from the folder of the project. A path that starts with `/` says that itself. */
export function placeIn(folder: string, path: string): string {
  if (path.startsWith('/')) return path.slice(1);
  return folder === '' ? path : `${folder}/${path}`;
}

/** Everything there is to know about the files a record lists. */
export function lookFor({ steps }: StagedWork, folder: string, media: Pick<Media, 'look'>): OnDisk {
  const listed = steps.flatMap((step) => [...handedIn(step), ...evidenceOf(step)]);
  const paths = new Set([...withoutLinks(listed).map(({ path }) => path), ...listed.flatMap(licenseCopies)]);
  return new Map(
    [...paths].flatMap((path) => {
      const file = media.look(placeIn(folder, path));
      return file ? [[path, file] as const] : [];
    }),
  );
}

type HandedIn = ReturnType<typeof handedIn>[number];

/** The record with each handed-in file changed, or left out. */
function withFiles(work: StagedWork, change: (file: HandedIn) => HandedIn[]): StagedWork {
  const steps = work.steps.map(({ files, attachments, ...step }) =>
    Object.assign(
      step,
      files && { files: files.flatMap((file) => change(file)) },
      attachments && { attachments: attachments.flatMap((file) => change(file)) },
    ),
  );
  return { ...work, steps };
}

/** As its files are now, so an edit after the hand-in counts as a change. */
export const asOnDisk = (work: StagedWork, found: OnDisk): StagedWork =>
  withFiles(work, (file) => {
    const sha256 = 'path' in file ? found.get(file.path)?.sha256 : undefined;
    return [sha256 === undefined ? file : { ...file, sha256 }];
  });

/** Only the files that Git gave other line endings. Whoever didn't touch them has to know why they changed. */
function onlyTurned(work: StagedWork, found: OnDisk): StagedWork {
  const { steps } = withFiles(work, (file) => {
    if (!('path' in file)) return [];
    const now = found.get(file.path);
    return now && now.sha256 !== file.sha256 && now.lineEndings.includes(file.sha256 ?? '') ? [file] : [];
  });
  return { ...work, steps };
}

/** What only Git did to the files, by the ones that were saved. */
export const turnedProblems = (recorded: StagedWork, found: OnDisk): string[] =>
  fileProblems(onlyTurned(recorded, found), new Map(), found);

/** `revisions` are those of the record with its files as they are now. */
export const missingProblems = (
  type: StagedType,
  work: StagedWork,
  revisions: ReadonlyMap<string, string>,
  found: OnDisk,
): string[] => fileProblems(withMissing(type, work), revisions, found);

const NO_FOLDER =
  'Could not locate the asset folder. Ensure glopper.json is in only one asset folder, or run glopper new-id on a copied folder';

/** For a record with stages without a folder. `shut` says which ones can be it and can't be opened, so nobody knows that it is gone. */
export function lostProblems({ steps }: StagedWork, shut: readonly string[] = []): readonly string[] {
  if (!steps.some((step) => withoutLinks(handedIn(step)).length > 0)) return [];
  return shut.length > 0 ? shut : [NO_FOLDER];
}
