/** What shows a file small, and what its type found out about it. */
import type { CoverFile } from '#backend/cache/made/cover.ts';
import { drawnAs, measuredOf } from '#backend/cache/measured.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { isAddress } from '#backend/rules/files.ts';
import { firstOf, isSent, isWaiting, needed, previewOf, urlOf } from './address.ts';
import { linked, type Cover } from './linked.ts';
import { nameFrom } from '#calls/shapes/file-name.ts';

/** `seen` is the file as it is now. */
export function shownSmall(now: Now, { path, name, program }: CoverFile, seen = fileAt(now.db, path)): Cover {
  if (isAddress(path)) return linked(now, path, name);
  const type = typeOf(now.types, path);
  const own = {
    path,
    name: name ?? nameFrom(path),
    type: type?.id ?? null,
    preview: null,
    ...(program !== undefined && { program }),
  };
  if (!seen) return { ...own, state: 'missing' };
  if (seen.found?.isAway === true) return { ...own, state: 'not here' };
  const { sha256: mark, toDownload } = seen.found ?? {};
  const there = { ...own, ...(isSent(now, path) && { url: urlOf(now.id, path, mark) }), bytes: seen.bytes };
  if (mark === undefined) return there;
  const absent = { ...own, mark, bytes: toDownload ?? seen.bytes, state: 'not downloaded' } as const;
  if (toDownload !== undefined) return absent;
  const said = type && measuredOf(now.db, mark, type);
  // Until then nobody knows what else it needs, so nobody draws it
  if (!said) return { ...there, mark };
  const { names = [], shows: _, leads: __, loads: ___, pictures, icons, ...measured } = said;
  if (isWaiting(now, path, names)) return absent;
  const drawn = drawnAs(now.db, { place: path, mark, type, names });
  const place = previewOf(now.id, drawn);
  const [picture, icon] = [firstOf(now, path, pictures), firstOf(now, path, icons)];
  return {
    ...there,
    ...measured,
    name: name ?? measured.title ?? own.name,
    mark,
    needs: needed(now, path, names),
    ...(now.previews.has(drawn) ? { preview: place } : { previewAt: place }),
    ...(picture !== undefined && { preview: picture }),
    ...(icon !== undefined && { icon }),
  };
}

/** What stands for a record. A page on another website only does with its picture, or while nobody has looked for one. */
export function coverOf(now: Now, file: CoverFile): Cover | undefined {
  const shown = shownSmall(now, file);
  const isBare = shown.link !== undefined && shown.url === undefined && shown.preview === null;
  return isBare && shown.unseen !== true ? undefined : shown;
}
