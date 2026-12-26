/** What the types of files found out about them. */
import type { FileType } from '#backend/files/file-type.ts';
import type { Measured } from '#backend/files/type-code.ts';
import { placeBeside } from '#backend/files/needed.ts';
import { hashOf } from './content.ts';
import { type Database, unpacked } from './database.ts';
import { markIn, Pictures } from './pictures.ts';
import { fileAt } from './stored.ts';
import { forgetWebsites } from './websites.ts';

/** By the fingerprint of the file. None while nobody has measured it. */
export function measuredOf(db: Database, mark: string, { id, version }: FileType): Measured | undefined {
  const sql = 'select said from measured where mark = ? and type = ? and version = ?';
  const [row] = db.all<[string]>(sql, mark, id, version);
  return row && unpacked<Measured>(row[0]);
}

/** Whether any record lists a file with this in it. */
export const isListed = (db: Database, mark: string): boolean =>
  db.one("select 1 from media where found->>'$.sha256' = ? limit 1", mark) !== undefined;

/** What the small picture of a file is called. That is another one once a file that this one `names` has changed. */
export function drawnAs(db: Database, place: string, mark: string, names: readonly string[] = []): string {
  if (names.length === 0) return mark;
  const marks = names.map((name) => fileAt(db, placeBeside(place, name))?.found?.sha256 ?? '');
  return `${mark}-${hashOf(marks.join(' '))}`;
}

/** Whether a small picture still shows a file as it is. */
function isWanted(db: Database, drawn: string): boolean {
  const mark = markIn(drawn);
  const places = db.all<[string]>("select place from media where found->>'$.sha256' = ?", mark);
  const all = db.all<[string]>('select said from measured where mark = ?', mark);
  const names = all.map(([said]) => unpacked<Measured>(said).names);
  return places.some(([place]) => names.some((own) => drawnAs(db, place, mark, own) === drawn));
}

/** Forgets what is known about files and links that no record lists any more. */
export function forget(db: Database, root: string): void {
  new Pictures(root, 'previews').only((drawn) => isWanted(db, drawn));
  db.change(() => {
    db.run("delete from measured where not exists (select 1 from media where found->>'$.sha256' = mark)");
  });
  forgetWebsites(db, root);
}
