/** The marks of files that records list, and how they were the last time. */
import { Folders, placeOfExtension } from '#backend/files/folders.ts';
import { isSame, type Mark } from '#backend/files/look.ts';
import { isAway, LATE, type NotRead } from '#backend/files/shut.ts';
import { everyFile } from '#backend/storage/brought.ts';
import { answered, type Steps } from './database.ts';
import type { Taking } from './how.ts';

/** The mark of a file that nobody can open right now. None is like this, so the next look tries again. */
export const UNKNOWN: Mark = { size: -1, changed: 0 };

/** The mark of one that isn't on this computer, or that nobody can tell anything about right now. */
export const NOT_HERE: Mark = { size: -1, changed: -1 };

/** The mark that a file now has, given what was known of it. */
export function markNow(now: Mark | NotRead | null | undefined, before: Mark | undefined): Mark | undefined {
  if (!now || !('code' in now)) return now ?? undefined;
  if (now.code === LATE && before !== undefined && before.size >= 0) return before; // it is still there, as far as anybody knows
  return isAway(now) ? NOT_HERE : UNKNOWN;
}

/** A file with the size and date it had, which are none when it wasn't there. */
export type Row = [place: string, size: number | null, changed: number | null];

export const markIn = ([, size, changed]: Row): Mark | undefined =>
  size === null || changed === null ? undefined : { size, changed };

/** The places of those that are other files now. */
export async function othersAmong(project: Taking, rows: readonly Row[]): Promise<string[]> {
  const marks = await everyFile(project).listed(rows.map(([place]) => place));
  const isOther = (row: Row) => {
    const before = markIn(row);
    return !isSame(before, markNow(marks.get(row[0]), before));
  };
  return rows.filter(isOther).map(([place]) => place);
}

/** The same for whoever takes a rest until there is an answer. */
export const othersIn = (project: Taking, rows: readonly Row[]): Steps<string[]> =>
  answered(othersAmong(project, rows));

/** Whether a file that an extension brings, and a record lists, is another one than when it was last seen. Somebody has to know that at once. */
export function isAnyBroughtChanged({ db, installed }: Taking): boolean {
  const folders = new Folders(installed.extensions);
  const rows = db.all<Row>("select place, size, changed from media where place like ? || '%'", placeOfExtension(''));
  return rows.some((row) => {
    const before = markIn(row);
    const now = folders.mark(row[0], (one) => isSame(before, one));
    return !isSame(before, typeof now === 'string' ? UNKNOWN : now);
  });
}
