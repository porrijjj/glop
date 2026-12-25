/** The files that a record lists besides those of steps. */
import { listedIn, placesOf } from '#backend/cache/made/shown.ts';
import type { Now } from '#backend/cache/now.ts';
import type { StoredRecord } from '#backend/cache/stored.ts';
import { placeOfExtension } from '#backend/files/folders.ts';
import { asFile } from '#backend/rules/files.ts';
import type { ListedFile } from '#backend/rules/shapes.ts';
import { fullOf } from './address.ts';
import type { File } from './facts.ts';
import { Files } from './files.ts';
import { type AssetHere, filesWithoutPlan, savedAsset, savedRecord } from './saved.ts';

/** The files that a record itself lists. Those of an asset belong to its steps, as long as somebody can say where it stands. */
function listOf(now: Now, record: StoredRecord, saved = savedRecord(now, record)): readonly ListedFile[] {
  if (record.row.files) return record.row.files.map(asFile);
  if (saved && 'parts' in saved) return record.row.stages ? [] : filesWithoutPlan(saved);
  return saved ? saved.text.files.map(asFile) : [];
}

/** What is known about files of a record, besides those of a step. An extension has properties of its own for its files. */
function filesOf(now: Now, { row: { folder } }: StoredRecord, listed: readonly ListedFile[], asset?: AssetHere): Files {
  const from =
    asset?.here ??
    [...now.setup.withAssets.values()].find(({ extension }) => placeOfExtension(extension.id) === folder);
  return new Files(now, folder, listed, { properties: from?.extension.file_properties, past: () => asset });
}

/** What an extension brings isn't in the project, so whoever wants to open it has to know where else. */
function withFull(now: Now, file: File): File {
  const full = fullOf(now, file.path);
  return full === undefined ? file : { ...file, full };
}

/** Any other file that a record or its history lists, such as one with a comment. */
export function listedFile(now: Now, record: StoredRecord, path: string): File {
  const { folder = '' } = record.row;
  const asset = savedAsset(now, record);
  const saved = asset?.saved ?? savedRecord(now, record);
  const listed = listedIn(saved?.events ?? [], listOf(now, record, saved));
  const files = filesOf(now, record, listed, asset);
  const isIt = (one: ListedFile) => placesOf(folder, [one])[0] === path;
  // The last one says what is known about it now
  const own = listed.findLast(isIt) ?? { path: folder === '' ? path : path.slice(folder.length + 1) };
  return withFull(now, files.show(own));
}

/** Those of a task, a validation or a tool, in the order it lists them. */
export function ownFiles(now: Now, found: StoredRecord): File[] {
  const listed = listOf(now, found);
  const files = filesOf(now, found, listed);
  return listed.map((file) => withFull(now, files.show(file)));
}
