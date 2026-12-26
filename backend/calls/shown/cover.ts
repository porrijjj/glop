/** What shows a file small, and what its type found out about it. */
import type { CoverFile } from '#backend/cache/made/cover.ts';
import { drawnAs, measuredOf } from '#backend/cache/measured.ts';
import type { Now } from '#backend/cache/now.ts';
import { fileAt } from '#backend/cache/stored.ts';
import { typeOf } from '#backend/files/file-type.ts';
import { isAddress } from '#backend/rules/files.ts';
import { isSent, needed, previewOf, urlOf } from './address.ts';
import { linked, type Cover } from './linked.ts';
import { baseOf } from './origins.ts';

/** `seen` is the file as it is now. */
export function shownSmall(now: Now, { path, name }: CoverFile, seen = fileAt(now.db, path)): Cover {
  if (isAddress(path)) return linked(now.types, path, name);
  const type = typeOf(now.types, path);
  const own = { path, name: name ?? baseOf(path), type: type?.id ?? null, preview: null };
  if (!seen) return { ...own, state: 'missing' };
  const mark = seen.found?.sha256;
  const there = { ...own, ...(isSent(now, path) && { url: urlOf(now.id, path, mark) }), bytes: seen.bytes };
  if (mark === undefined) return there;
  const said = type && measuredOf(now.db, mark, type);
  // Until then nobody knows what else it needs, so nobody draws it
  if (!said) return { ...there, mark };
  const { names = [], shows: _, leads: __, ...measured } = said;
  const drawn = drawnAs(now.db, path, mark, names);
  const place = previewOf(now.id, drawn);
  return {
    ...there,
    ...measured,
    mark,
    needs: needed(now, path, names),
    ...(now.previews.has(drawn) ? { preview: place } : { previewAt: place }),
  };
}
