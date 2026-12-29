/**
 * What is known about files outlives everything else in a cache, since a file is still the same one after an update of
 * Glopper. So nobody reads large ones again because of that.
 */
import { DatabaseSync, type SQLOutputValue } from 'node:sqlite';
import { markOf } from './ours.ts';

/** Another number leaves all of it behind too. Raise it when `media` or `measured` is kept another way, or something in one would come out differently. */
const FORM = '1';
/** Caches of this form didn't say that number yet. They are from 0.1.0-beta.4, and this can go once nobody has one any more. */
const UNSAID = 62;

type Table = readonly Record<string, SQLOutputValue>[];
export interface Carried {
  readonly media: Table;
  readonly measured: Table;
}
const NOTHING: Carried = { media: [], measured: [] };

/** What a cache of another form knows. None when it isn't from here, or can't be read. */
export function carriedFrom(place: string): Carried | undefined {
  let from: DatabaseSync | undefined;
  try {
    const db = new DatabaseSync(place);
    from = db;
    const read = (sql: string) => db.prepare(sql).all();
    const first = (sql: string) => Object.values(read(sql)[0] ?? {})[0];
    if (first('pragma application_id') !== markOf(place)) return undefined; // before anything that somebody else could have made
    const form = first("select value from notes where name = 'files'");
    if (form !== FORM && !(form === undefined && first('pragma user_version') === UNSAID)) return undefined;
    return {
      media: read('select place, size, changed, found from media where found is not null'),
      measured: read('select mark, type, version, said from measured'),
    };
  } catch {
    return undefined; // all of it can be found out again
  } finally {
    from?.close();
  }
}

/** Puts it into a new cache, which says from now on how it is kept. */
export function carry(db: DatabaseSync, { media, measured } = NOTHING): void {
  db.prepare("insert into notes values ('files', ?)").run(FORM);
  const [file, said] = [
    db.prepare('insert into media values (:place, :size, :changed, :found)'),
    db.prepare('insert into measured values (:mark, :type, :version, :said)'),
  ];
  for (const one of media) file.run(one);
  for (const one of measured) said.run(one);
}
