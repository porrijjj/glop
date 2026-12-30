import type { Now } from '#backend/cache/now.ts';
import { fileAt, listing } from '#backend/cache/stored.ts';
import type { Drawing } from '#backend/files/drawn.ts';
import { mediaTypeOf } from '#backend/files/file-type.ts';
import { Folders, inExtension, placeOfExtension } from '#backend/files/folders.ts';
import { DRAWN } from '#backend/files/for-page.ts';
import { foundIn } from '#backend/files/around.ts';
import { folderOf } from '#backend/files/places.ts';
import type { Here } from './here.ts';
import { isSent } from './shown/address.ts';

/** A file somebody may have, as it was when Glopper last looked. */
export interface Served {
  readonly bytes: number;
  readonly changed: number;
  readonly mark: string | undefined;
  /** What a browser has to know of it. */
  readonly mediaType: string | undefined;
}

/** None for one that no record lists, also when it lies in the project, and for one that isn't downloaded. */
function servedIn(now: Now, path: string): Served | undefined {
  const isThere = listing(now.db, path).length > 0 && isSent(now, path);
  const seen = isThere ? fileAt(now.db, path) : undefined;
  if (!seen || seen.found?.toDownload !== undefined) return undefined;
  const { bytes, changed, found } = seen;
  return { bytes, changed, mark: found?.sha256, mediaType: mediaTypeOf(now.types, path) };
}

/** Which file somebody wants. */
export interface Wanted {
  readonly project: string;
  /** Where it is for everything that knows files by their place. */
  readonly place: string;
  /** Its full path. None for one of an extension that isn't here. */
  readonly file: string | undefined;
}

/** Where a file of a project is. What an extension brings has another address. */
export async function inProject(here: Here, [project = '', ...names]: readonly string[]): Promise<Wanted | undefined> {
  const place = names.join('/');
  if (!here.ids.includes(project) || inExtension(place) !== undefined) return undefined;
  const file = await here.show(project, ({ folders }) => folders.file(place));
  return { project, place, file };
}

/** Where a file of an extension is. Any project that is open can list it, unless nobody can open its folder now. */
export async function inInstalled(here: Here, [id = '', ...names]: readonly string[]): Promise<Wanted | undefined> {
  const place = `${placeOfExtension(id)}/${names.join('/')}`;
  for (const project of here.open.filter((one) => foundIn(here.folder(one)) === 'there')) {
    const file = await here.show(project, ({ db, folders }) =>
      listing(db, place).length > 0 ? folders.file(place) : undefined,
    );
    if (file !== undefined) return { project, place, file };
  }
  return undefined;
}

/** The full path of what the extension `id` draws something with, at `place` in its folder. None when a link leads out of there. */
export function forDrawing(here: Here, id: string, place: string): string | undefined {
  const { installed } = here;
  // Also what no project uses
  const all: Drawing[] = [...installed.types, ...DRAWN.flatMap(([list]): readonly Drawing[] => installed[list])];
  const drawing = all.find(
    ({ extension, page }) => extension === id && page !== undefined && place.startsWith(`${folderOf(page)}/`),
  );
  if (!drawing) return undefined;
  const [folders, at] = [new Folders('', [{ id, folder: drawing.folder() }]), `${placeOfExtension(id)}/${place}`];
  return typeof folders.mark(at, () => false) === 'object' ? folders.file(at) : undefined;
}

/**
 * What is known about a file that is on its way to the page. When it isn't as `isSame` finds it, Glopper looks once
 * more.
 */
export async function served(
  here: Here,
  { project, place }: Wanted,
  isSame: (known: Served) => boolean,
): Promise<Served | undefined> {
  const known = await here.show(project, (now) => servedIn(now, place));
  if (known && isSame(known)) return known;
  await here.look(project);
  const again = await here.show(project, (now) => servedIn(now, place));
  return again && isSame(again) ? again : undefined;
}
