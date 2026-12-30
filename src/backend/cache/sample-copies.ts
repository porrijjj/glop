/** Many tasks in the cache of a project that no file has, for tests and for work on the page. Writing that many files takes minutes. */
import { join } from 'node:path';
import { folderFor } from '#backend/files/lock.ts';
import { atOnce, Database } from './database.ts';
import { Keep } from './keep.ts';
import { newVersionOf } from './notes.ts';
import { sortKey } from './order.ts';

export interface Copy {
  readonly id: string;
  readonly name: string;
  readonly at: Date;
}

/** `root` is a project that somebody has looked at before. */
function changing(root: string, work: (db: Database, keep: Keep) => void): void {
  const db = new Database(join(folderFor(root), 'cache.db'));
  try {
    db.change(() => {
      const keep = new Keep(db, []);
      work(db, keep);
      atOnce(newVersionOf(db, keep.changed));
    });
  } finally {
    db.close();
  }
}

const takeOut = (keep: Keep, ids: Iterable<string>) => {
  for (const id of ids) keep.only(id, new Set());
};

const COPIES = `with copy as (select value->>0 as id, value->>1 as name, value->>2 as called, value->>3 as sort, value->>4 as at
  from json_each(?))`;

/** Puts in copies of a task. Each takes the place of the one that had its ID. A look at the files leaves them as they are. */
export const putCopies = (root: string, task: string, copies: readonly Copy[]): void =>
  changing(root, (db, keep) => {
    const ids = copies.map(({ id }) => id);
    takeOut(keep, ids);
    const last = db.one('select max(n) from items') ?? 0;
    const all = JSON.stringify(
      copies.map(({ id, name, at }) => [id, name, name.toLowerCase(), sortKey(name), at.getTime()]),
    );
    // All at once, since a hundred thousand one by one take many times longer
    db.run(
      `${COPIES} insert into items (id, kind, type, record, name, called, sort, said, row, worked, mark)
        select copy.id, kind, type, copy.id, copy.name, copy.called, copy.sort, copy.called, row, worked, ''
        from copy, items where items.id = ?`,
      all,
      task,
    );
    db.run(
      `${COPIES} insert into facts (kind, property, n, place, value)
        select said.kind, property, items.n, place, iif(property = 'at', at, said.value)
        from copy join items on items.id = copy.id, facts as said
        where said.n = (select n from items where id = ?) order by property, items.n`,
      all,
      task,
    );
    for (const [item] of db.all<[number]>('select n from items where n > ?', last)) keep.changed.add(item);
  });

export const takeCopies = (root: string, ids: Iterable<string>): void =>
  changing(root, (_, keep) => takeOut(keep, ids));
