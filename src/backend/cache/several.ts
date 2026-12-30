/** Finds records that have the same ID. Glopper never makes two, but a copied folder is one. */
import { idIn } from '#backend/files/ids.ts';
import * as places from '#backend/files/places.ts';
import { Problems } from '#backend/files/problems.ts';
import type { Read } from '#backend/files/read.ts';
import type { Database } from './database.ts';
import { inside } from './some.ts';

/** Several with the same ID count as none, since nobody knows which one is meant. That isn't the same as being gone. */
export function several(id: string, folders: readonly string[]): Read<undefined> | undefined {
  const problems = new Problems();
  problems.apart(new Map([[id, folders]]));
  return problems.lost.length > 0 ? { value: undefined, problems: problems.lost } : undefined;
}

/** The same by what was taken in last. */
export function severalKept(db: Database, id: string): Read<undefined> | undefined {
  const texts = db.all<[string]>(
    'select place from texts where place >= ? and place < ? and place like ? order by place',
    ...inside(places.WORK),
    `%${places.textOf(id)}`,
  );
  return several(id, foldersIn(texts.flat()).get(id) ?? []);
}

/** The folders of records, by the ID at their end. */
export const foldersIn = (files: Iterable<string>): Map<string, string[]> =>
  Map.groupBy(
    Array.from(files).flatMap((place) => {
      const folder = places.recordOf(place);
      return folder !== undefined && place === places.textOf(folder) ? [folder] : [];
    }),
    (folder) => idIn(folder) ?? '',
  );
