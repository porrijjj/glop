/** What shows a file small, and what its type found out about it. */
import type { CoverFile } from '#backend/cache/made/cover.ts';
import { measuredOf } from '#backend/cache/measured.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { type FileType, typeOf } from '#backend/files/file-type.ts';
import { isAddress } from '#backend/rules/files.ts';
import type { Given } from '#calls/call.ts';
import type { cover } from '#calls/shapes/files.ts';
import { baseOf } from './origins.ts';

export type Cover = Given<typeof cover>;

const inAddress = (...names: readonly string[]) => names.map(encodeURIComponent).join('/');
/** Where the page gets a file. With its fingerprint a browser can keep it for good. */
const urlOf = (project: string, place: string, mark: string | undefined): string =>
  `/files/${inAddress(project, ...place.split('/'))}${mark === undefined ? '' : `?v=${mark}`}`;

const withoutScheme = (link: string) => link.replace(/^https?:\/\//u, '').replace(/\/+$/u, '');

function nameBehind(link: string): string {
  const { pathname } = new URL(link);
  try {
    return baseOf(decodeURIComponent(pathname));
  } catch {
    return baseOf(pathname); // a percent sign that stands for itself
  }
}

/** Its own website has it, so there is no smaller picture of it. */
function linked(link: string, name: string | undefined, type: FileType | undefined): Cover {
  return {
    path: link,
    name: name ?? (type ? nameBehind(link) : withoutScheme(link)),
    type: type?.id ?? null,
    ...(type && { url: link.replace(/#.*$/u, '') }),
    preview: null,
    link,
    site: new URL(link).hostname,
  };
}

/** `seen` is the file as it is now. */
export function shownSmall(now: Now, { path, name }: CoverFile, seen = fileAt(now.db, path)): Cover {
  const type = typeOf(now.types, path);
  if (isAddress(path)) return linked(path, name, type);
  const own = { path, name: name ?? baseOf(path), type: type?.id ?? null, preview: null };
  if (!seen) return { ...own, state: 'missing' };
  const mark = seen.found?.sha256;
  const there = { ...own, url: urlOf(now.id, path, mark), bytes: seen.bytes };
  if (mark === undefined) return there;
  return {
    ...there,
    mark,
    preview: now.previews.has(mark) ? `/previews/${inAddress(now.id, mark)}.webp` : null,
    ...(type && measuredOf(now.db, mark, type)),
  };
}
