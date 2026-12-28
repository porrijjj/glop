/** The files that stand with one in the same comment. */
import type { Now } from '#backend/cache/now.ts';
import { eventNamed, type StoredRecord } from '#backend/cache/stored.ts';
import { commentWith } from '#backend/files/places.ts';
import type { Given } from '#calls/call.ts';
import type { cover } from '#calls/shapes/files.ts';
import { filesOf } from './files-of.ts';

type Beside = Pick<Given<typeof cover>, 'path' | 'type' | 'state'>;

/** Those that lie with this one in the folder of a comment. A record's own file can be in many comments, so it has none. */
export function filesBeside(now: Now, { id, row }: StoredRecord, path: string): Beside[] {
  const { place = '' } = row;
  const comment = commentWith(place, path);
  const files = comment === undefined ? [] : (eventNamed(now.db, id, comment)?.row.files ?? []);
  const shown = filesOf(now, id, files);
  return files
    .map((file) => shown.show(file))
    .filter((file) => commentWith(place, file.path) !== undefined)
    .map(({ path: at, type, state }) => (state ? { path: at, type, state } : { path: at, type }));
}
