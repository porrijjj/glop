/** What the types of files found out about them. */
import type { FileType } from '#backend/files/file-type.ts';
import type { Measured } from '#backend/files/type-code.ts';
import { type Database, unpacked } from './database.ts';
import { Previews } from './previews.ts';

/** By the fingerprint of the file. None while nobody has measured it. */
export function measuredOf(db: Database, mark: string, { id, extension, version }: FileType): Measured | undefined {
  const sql = 'select said from measured where mark = ? and type = ? and extension = ? and version = ?';
  const [row] = db.all<[string]>(sql, mark, id, extension, version);
  return row && unpacked<Measured>(row[0]);
}

/** Whether any record lists a file with this in it. */
export const isListed = (db: Database, mark: string): boolean =>
  db.one("select 1 from media where found->>'$.sha256' = ? limit 1", mark) !== undefined;

/** Forgets what is known about files that no record lists any more. */
export function forget(db: Database, root: string): void {
  new Previews(root).only((mark) => isListed(db, mark));
  db.change(() => {
    db.run("delete from measured where not exists (select 1 from media where found->>'$.sha256' = mark)");
  });
}
