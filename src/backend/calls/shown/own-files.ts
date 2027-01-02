/** The files that a record lists besides those of steps. */
import { listedIn } from '#backend/cache/made/shown.ts';
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { placeOfExtension } from '#backend/files/folders.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { fullOf } from './address.ts';
import type { File } from './facts.ts';
import { Files } from './files.ts';
import { listingsOf, listOf } from './listings.ts';
import { type StagedHere, savedStaged, savedRecord } from './saved.ts';

/** What is known about files of a record, besides those of a step. An extension has properties of its own for its files. */
function filesOf(now: Now, { row: { folder } }: StoredRecord, listed: readonly ListedFile[], work?: StagedHere): Files {
  const from =
    work?.here ?? [...now.setup.withTypes.values()].find(({ extension }) => placeOfExtension(extension.id) === folder);
  return new Files(now, folder, listed, { properties: from?.extension.file_properties, past: () => work });
}

/** What an extension brings isn't in the project, so whoever wants to open it has to know where else. */
function withFull(now: Now, file: File): File {
  const full = fullOf(now, file.path);
  return full === undefined ? file : { ...file, full };
}

/** Any other file that a record or its history lists, such as one with a comment. */
export function listedFile(now: Now, record: StoredRecord, path: string): File {
  const { folder = '' } = record.row;
  const work = savedStaged(now, record);
  const saved = work?.saved ?? savedRecord(now, record);
  const listed = listedIn(saved?.events ?? [], listOf(now, record, saved));
  const files = filesOf(now, record, listed, work);
  // The last one says what is known about it now
  const own = listingsOf(now, record, path, saved).at(-1) ?? {
    path: folder === '' ? path : path.slice(folder.length + 1),
  };
  return withFull(now, files.show(own));
}

/** Those of work without stages, a validation or a tool, in the order it lists them. */
export function ownFiles(now: Now, found: StoredRecord): File[] {
  const listed = listOf(now, found);
  const files = filesOf(now, found, listed);
  return listed.map((file) => withFull(now, files.show(file)));
}
