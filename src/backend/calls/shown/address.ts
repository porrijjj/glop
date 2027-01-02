/** Where a file is, for the page and for whoever asks at a command line. */
import type { Now } from '#backend/cache/now.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { inExtension, placeOfRows } from '#backend/files/folders.ts';
import { placeBeside } from '#backend/files/said-by-file.ts';
import { addressOf, asFile, isAddress } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';

export const inAddress = (...names: readonly string[]) => names.map(encodeURIComponent).join('/');
/**
 * Whether the page can have a file. Of what an extension brings it only gets what a type can show. A script or a page is only
 * text there, so it can't act as the page.
 */
export const isSent = ({ types }: Pick<Now, 'types'>, place: string): boolean =>
  inExtension(place) === undefined || typeOf(types, place) !== undefined;

/** Where the page gets a file. With its fingerprint a browser can keep it for good. */
export function urlOf(project: string, place: string, mark: string | undefined): string {
  const inside = inExtension(place);
  const address =
    inside === undefined
      ? `/files/${inAddress(project, ...place.split('/'))}`
      : `/extensions/${inAddress(...inside.split('/'))}`;
  return `${address}${mark === undefined ? '' : `?v=${mark}`}`;
}

/** Where the page gets a small picture, and leaves one that it drew. */
export const previewOf = (project: string, drawn: string): string => `/previews/${inAddress(project, drawn)}.webp`;

/** Where the page gets the files that this one names. One that no record lists isn't there. */
export const needed = ({ db, id }: Now, path: string, names: readonly string[]): Record<string, string> =>
  Object.fromEntries(
    names.flatMap((name) => {
      const place = placeBeside(path, name);
      const seen = fileAt(db, place);
      return seen ? [[name, urlOf(id, place, seen.found?.sha256)]] : [];
    }),
  );

/** Where the page gets the first of these that is there. One can be written out in the file itself. */
export const firstOf = ({ db, id }: Now, path: string, names: readonly string[] = []): string | undefined =>
  names
    .map((name) => {
      if (name.startsWith('data:image/')) return name;
      const place = placeBeside(path, name);
      const { found } = fileAt(db, place) ?? {};
      return found && found.toDownload === undefined ? urlOf(id, place, found.sha256) : undefined;
    })
    .find((at) => at !== undefined);

/** Whether any of them isn't downloaded, so that this one can't be shown as it is. */
export const isWaiting = ({ db }: Now, path: string, names: readonly string[]): boolean =>
  names.some((name) => fileAt(db, placeBeside(path, name))?.found?.toDownload !== undefined);

/** The full path of a file that an extension brings. None for one of a project, whose place is enough. */
export const fullOf = ({ folders }: Now, place: string): string | undefined =>
  folders.file(place)?.replaceAll('\\', '/');

/** Where somebody finds the files that a validation or a tool lists: the full paths of those of an extension, the places of those in the project, and the addresses of links. */
export const whereIn = (now: Now, extension: string, files: readonly (string | ListedFile)[] = []): string[] =>
  files.map((file) => {
    const own = addressOf(asFile(file));
    const place = `${placeOfRows(extension)}/${own}`;
    if (isAddress(own)) return own;
    return inExtension(place) === undefined ? place : (fullOf(now, place) ?? own);
  });
