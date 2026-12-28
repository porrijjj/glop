/** The files that somebody needs to understand a report: what it is about, what that is compared with, and what all of it was made from. */
import type { Ever } from '#backend/files/ever.ts';
import type { History } from '#backend/files/history.ts';
import { stagedNow } from '#backend/files/now.ts';
import type { SavedStaged } from '#backend/files/read.ts';
import { attachedTo, withoutLinks } from '#backend/rules/files.ts';
import { originsOf } from '#backend/rules/info.ts';
import type { ListedFile, Result } from '#backend/rules/shapes.ts';

type Judged = Pick<Result, 'file' | 'evidence'>;

/** Those beside what a reviewer saw, as the record was then. */
export const filesThen = (saved: SavedStaged, history: History, rows: readonly Judged[], ever: Ever): ListedFile[] =>
  filesBeside(rows, stagedNow(saved, history).steps.flatMap(attachedTo), ever);

/** `all` are the files that the record had then. */
export function filesBeside(rows: readonly Judged[], all: readonly ListedFile[], ever: Ever): ListedFile[] {
  const known = new Map(withoutLinks(all).map((file) => [file.path, file]));
  const at = (path = '') => known.get(path) ?? [];
  const madeFrom = (file: ListedFile) => originsOf(file).flatMap((origin) => ever.named(origin) ?? at(origin.path));
  const evidence = rows.flatMap((row) => row.evidence ?? []);
  const found = new Set([
    ...rows.flatMap(({ file }) => at(file)),
    ...evidence.flatMap((file) => ('against' in file && typeof file.against === 'string' ? at(file.against) : [])),
    ...evidence.flatMap(madeFrom),
  ]);
  for (const file of found) for (const one of madeFrom(file)) found.add(one);
  return [...found];
}
