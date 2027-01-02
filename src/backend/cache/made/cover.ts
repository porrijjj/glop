/** Which file stands for a record: the first one there with something to see or hear, as its type says. */
import type { Media } from '#backend/cache/media.ts';
import type { ExtensionHere } from '#backend/cache/setup.ts';
import { commentsOf } from '#backend/files/now.ts';
import { type FileType, isStartable, typeOf } from '#backend/files/file-type.ts';
import type { SavedByHand } from '#backend/files/read.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { shownIn } from '#backend/rules/uses.ts';
import { placeIn } from './on-disk.ts';
import type { Standing } from './standing.ts';

/** From the folder of the project, or the address of a link. */
export interface CoverFile {
  readonly path: string;
  readonly name?: string;
  readonly program?: string;
}

/** What tells which file can be one. */
export interface Choosing {
  readonly media: Media;
  readonly types: readonly FileType[];
}

interface In {
  /** Where the paths of the files start. */
  readonly folder: string;
  readonly files: readonly (ListedFile | string)[];
}

/** The first of them that can be one, a page on another website or one that somebody can only start after all others. */
export function coverAmong(all: readonly In[], { media, types }: Choosing): CoverFile | undefined {
  let other: CoverFile | undefined;
  for (const { folder, file } of all.flatMap(({ folder: at, files }) =>
    files.map((one) => ({ folder: at, file: asFile(one) })),
  )) {
    const called = addressOf(file);
    const path = isAddress(called) ? called : placeIn(folder, called);
    const type = typeOf(types, path);
    const program = 'path' in file ? file.program : undefined;
    const cover = {
      path,
      ...(file.name !== undefined && { name: file.name }),
      ...(program !== undefined && { program }),
    };
    // An empty one is still being written
    const isThere = isAddress(path) || (media.mark(path)?.size ?? 0) > 0;
    if (type?.cover === true && isThere) return cover;
    if (isThere && (program !== undefined || isStartable(path) || (!type && isAddress(path)))) other ??= cover;
  }
  return other;
}

/** Of its furthest stage, the whole record before its parts, and never one that only supports the others. */
export function coverOfStaged(
  { now }: Standing,
  { extension }: ExtensionHere,
  folder: string | undefined,
  by: Choosing,
): CoverFile | undefined {
  if (!now || folder === undefined) return undefined;
  const order = now.whole.stages.map(({ id }) => id);
  const steps = Array.from(now.steps.values(), ({ step }) => step).toSorted(
    (a, b) =>
      order.indexOf(b.stage) - order.indexOf(a.stage) || Number(a.part !== undefined) - Number(b.part !== undefined),
  );
  return coverAmong(
    steps.flatMap((step) => shownIn({ extension }, step, folder)),
    by,
  );
}

/** The newest that somebody showed in a comment, before those of the record itself. */
export function coverByHand(saved: SavedByHand, by: Choosing): CoverFile | undefined {
  const shown = commentsOf(saved).flatMap(({ files = [] }) => files);
  return coverAmong([{ folder: saved.place, files: [...shown.toReversed(), ...saved.text.files] }], by);
}
