/** Where a record and its history list a file. */
import { listedIn, placesOf } from '#backend/cache/made/shown.ts';
import type { Now } from '#backend/cache/now.ts';
import { listing, type StoredRecord } from '#backend/cache/stored.ts';
import { isStartable } from '#backend/files/file-type.ts';
import { asFile } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { recordsFor } from './asked-records.ts';
import { filesBesideSteps, savedRecord } from './saved.ts';

/** The files that a record itself lists. Those of a record with stages belong to its steps, as long as somebody can say where it stands. */
export function listOf(now: Now, record: StoredRecord, saved = savedRecord(now, record)): readonly ListedFile[] {
  if (record.row.files) return record.row.files.map(asFile);
  return saved ? filesBesideSteps(saved, record.row.stages !== undefined) : [];
}

/** Each time that a record or its history lists the file at this path, the last one last. */
export const listingsOf = (
  now: Now,
  record: StoredRecord,
  path: string,
  saved = savedRecord(now, record),
): ListedFile[] =>
  listedIn(saved?.events ?? [], listOf(now, record, saved)).filter(
    (one) => placesOf(record.row.folder ?? '', [one])[0] === path,
  );

/** Whether the project lists that file with this program, or as one itself, so somebody can start it. */
export const canStart = (now: Now, path: string, program: string | undefined): boolean =>
  recordsFor(now, listing(now.db, path)).some((record) =>
    listingsOf(now, record, path).some(
      (one) => 'path' in one && one.program === program && (program !== undefined || isStartable(path)),
    ),
  );
