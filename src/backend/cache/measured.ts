/** What the types of files found out about them. */
import { type FileType, typeOf } from '#backend/files/file-type.ts';
import type { Measured } from '#backend/files/type-code.ts';
import { placeBeside } from '#backend/files/said-by-file.ts';
import { hashOf } from '#backend/rules/hash.ts';
import { type Database, unpacked } from './database.ts';
import { markIn, Pictures } from './pictures.ts';
import { fileAt } from './stored.ts';
import { forgetWebsites } from './websites.ts';

interface Drawn {
  readonly place: string;
  readonly mark: string;
  readonly type: FileType;
  readonly names?: readonly string[] | undefined;
}

/** By the fingerprint of the file. None while nobody has measured it. */
export function measuredOf(db: Database, mark: string, { id, version }: FileType): Measured | undefined {
  const sql = 'select said from measured where mark = ? and type = ? and version = ?';
  const [row] = db.all<[string]>(sql, mark, id, version);
  return row && unpacked<Measured>(row[0]);
}

/** Whether any record lists a file with this in it. */
export const isListed = (db: Database, mark: string): boolean =>
  db.one("select 1 from media where found->>'$.sha256' = ? limit 1", mark) !== undefined;

/**
 * What the small picture of a file is called. That is another one once its type draws another way, or once a file that this
 * one `names` has changed, so it is drawn again.
 */
export function drawnAs(db: Database, { place, mark, type, names = [] }: Drawn): string {
  const marks = names.map((name) => fileAt(db, placeBeside(place, name))?.found?.sha256 ?? '');
  return `${mark}-${hashOf([type.drawing, ...marks].join(' '))}`;
}

/** Whether a small picture still shows a file as it is, the way its type draws it. */
function isWanted(db: Database, types: readonly FileType[], drawn: string): boolean {
  const mark = markIn(drawn);
  const places = db.all<[string]>("select place from media where found->>'$.sha256' = ?", mark);
  return places.some(([place]) => {
    const type = typeOf(types, place);
    if (!type) return false;
    const said = measuredOf(db, mark, type);
    return said !== undefined && drawnAs(db, { place, mark, type, names: said.names }) === drawn;
  });
}

/** Forgets what is known about files and links that no record lists any more. */
export function forget(db: Database, root: string, types: readonly FileType[]): void {
  new Pictures(root, 'previews').only((drawn) => isWanted(db, types, drawn));
  db.change(() => {
    // Without the plus SQLite compares both as texts, and then it can't use the index and reads all files for each
    db.run("delete from measured where not exists (select 1 from media where found->>'$.sha256' = +mark)");
  });
  forgetWebsites(db, root);
}
