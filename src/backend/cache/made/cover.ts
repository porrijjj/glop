/** Which file stands for a record: the first one there with something to see or hear, as its type says. */
import type { Media } from '#backend/cache/media.ts';
import { commentsOf } from '#backend/files/now.ts';
import { type FileType, typeOf } from '#backend/files/file-type.ts';
import type { SavedTask } from '#backend/files/read.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { placeIn } from './on-disk.ts';
import type { Standing } from './standing.ts';

/** From the folder of the project, or the address of a link. */
export interface CoverFile {
  readonly path: string;
  readonly name?: string;
}

/** What tells which file can be one. */
export interface Choosing {
  readonly media: Media;
  readonly types: readonly FileType[];
}

/** The first of them that can be one, a page on another website only after all others. `folder` is where their paths start. */
export function coverAmong(
  files: readonly (ListedFile | string)[],
  folder: string,
  { media, types }: Choosing,
): CoverFile | undefined {
  let page: CoverFile | undefined;
  for (const file of files.map(asFile)) {
    const called = addressOf(file);
    const path = isAddress(called) ? called : placeIn(folder, called);
    const type = typeOf(types, path);
    const cover = { path, ...(file.name !== undefined && { name: file.name }) };
    if (!type && isAddress(path)) page ??= cover;
    // An empty one is still being written
    else if (type?.cover === true && (isAddress(path) || (media.mark(path)?.size ?? 0) > 0)) return cover;
  }
  return page;
}

/** Of its furthest stage, the whole record before its parts, and what somebody works on before what was handed in. */
export function coverOfStaged({ now }: Standing, folder: string | undefined, by: Choosing): CoverFile | undefined {
  if (!now || folder === undefined) return undefined;
  const order = now.whole.stages.map(({ id }) => id);
  const steps = Array.from(now.steps.values(), ({ step }) => step).toSorted(
    (a, b) =>
      order.indexOf(b.stage) - order.indexOf(a.stage) || Number(a.part !== undefined) - Number(b.part !== undefined),
  );
  const files = steps.flatMap(({ live = [], files: handedIn = [] }) => live.map(asFile).concat(handedIn));
  return coverAmong(files, folder, by);
}

/** The newest that somebody showed in a comment, before those of the task itself. */
export function coverOfTask(saved: SavedTask, by: Choosing): CoverFile | undefined {
  const shown = commentsOf(saved).flatMap(({ files = [] }) => files);
  return coverAmong([...shown.toReversed(), ...saved.text.files], saved.place, by);
}
