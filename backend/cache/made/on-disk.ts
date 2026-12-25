/** Compares an asset with its files as they are now. */
import type { Media } from '#backend/cache/media.ts';
import { fileProblems, type Found } from '#backend/rules/disk.ts';
import { asFile, evidenceOf, handedIn, withoutLinks } from '#backend/rules/files.ts';
import { licenseCopies } from '#backend/rules/info.ts';
import { withMissing } from '#backend/rules/plan.ts';
import type { Area, Asset } from '#backend/rules/shapes.ts';

/** What is known about each file, by its path in the folder of the asset. */
export type OnDisk = ReadonlyMap<string, Found>;

/** The place of a file of an asset, from the folder of the project. */
export const placeIn = (folder: string, path: string): string => (folder === '' ? path : `${folder}/${path}`);

/** Everything there is to know about the files an asset lists. */
export function lookFor({ steps }: Asset, folder: string, media: Pick<Media, 'look'>): OnDisk {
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

/** The asset with each handed-in file changed, or left out. */
function withFiles(asset: Asset, change: (file: HandedIn) => HandedIn[]): Asset {
  const steps = asset.steps.map(({ files, attachments, ...step }) =>
    Object.assign(
      step,
      files && { files: files.flatMap((file) => change(file)) },
      attachments && { attachments: attachments.flatMap((file) => change(file)) },
    ),
  );
  return { ...asset, steps };
}

/** As its files are now, so an edit after the hand-in counts as a change. */
export const asOnDisk = (asset: Asset, found: OnDisk): Asset =>
  withFiles(asset, (file) => {
    const sha256 = 'path' in file ? found.get(file.path)?.sha256 : undefined;
    return [sha256 === undefined ? file : { ...file, sha256 }];
  });

/** Only the files that Git gave other line endings. Whoever didn't touch them has to know why they changed. */
function onlyTurned(asset: Asset, found: OnDisk): Asset {
  const { steps } = withFiles(asset, (file) => {
    if (!('path' in file)) return [];
    const now = found.get(file.path);
    return now && now.sha256 !== file.sha256 && now.lineEndings.includes(file.sha256 ?? '') ? [file] : [];
  });
  return { ...asset, steps };
}

/** What only Git did to the files, by the ones that were saved. */
export const turnedProblems = (recorded: Asset, found: OnDisk): string[] =>
  fileProblems(onlyTurned(recorded, found), new Map(), found);

/** `revisions` are those of the asset with its files as they are now. */
export const missingProblems = (
  area: Area,
  asset: Asset,
  revisions: ReadonlyMap<string, string>,
  found: OnDisk,
): string[] => fileProblems(withMissing(area, asset), revisions, found);

const NO_FOLDER = 'Nobody knows where its files are, so put its glop.json back into their folder, once';

/** For an asset without a folder. */
export const lostProblems = ({ steps }: Asset): string[] =>
  steps.some((step) => withoutLinks(handedIn(step)).length > 0) ? [NO_FOLDER] : [];

/** When somebody last canceled an asset or changed a file of it. */
export function changedAt({ steps, canceled }: Asset, folder: string | undefined, media: Media): number | undefined {
  const paths = steps.flatMap((step) => withoutLinks([...(step.live ?? []).map(asFile), ...handedIn(step)]));
  const dates = paths.flatMap(({ path }) =>
    folder === undefined ? [] : (media.mark(placeIn(folder, path))?.changed ?? []),
  );
  const all = [...dates, ...(canceled ? [Date.parse(canceled.at)] : [])];
  return all.length === 0 ? undefined : Math.max(...all);
}
