/** What the types of files found out about them. */
import type { FileType, Measured } from '#backend/files/file-type.ts';
import { type Database, unpacked } from './database.ts';

/** By the fingerprint of the file. None while nobody has measured it. */
export function measuredOf(db: Database, mark: string, { id, version }: FileType): Measured | undefined {
  const sql = 'select said from measured where mark = ? and type = ? and version = ?';
  const [row] = db.all<[string]>(sql, mark, id, version);
  return row && unpacked<Measured>(row[0]);
}

/** Whether any record lists a file with this in it. */
export const isListed = (db: Database, mark: string): boolean =>
  db.one("select 1 from media where found->>'$.sha256' = ? limit 1", mark) !== undefined;
