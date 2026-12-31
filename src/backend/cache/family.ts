/** Which records have files in common, because one uses those of another. */
import type { Database } from './database.ts';
import { inSql, WORK } from './item.ts';

const usedBy = (db: Database, id: string): string[] =>
  db
    .all<[string]>(
      "select value from facts where property = 'uses' and n = (select n from items where id = ?) order by place",
      id,
    )
    .flat();

const using = (db: Database, id: string): string[] =>
  db
    .all<[string]>(
      `select id from items join facts using (n) where facts.kind in ${inSql(WORK)} and property = 'uses' and value = ?
        order by sort, id`,
      id,
    )
    .flat();

/** All that a record uses, and all that use any of those, also through others. Without the record itself. */
export function familyOf(db: Database, id: string): string[] {
  // A set also goes through what is added on the way
  const above = new Set([id]);
  for (const one of above) for (const other of usedBy(db, one)) above.add(other);
  const all = new Set([...above].toReversed());
  for (const one of all) for (const other of using(db, one)) all.add(other);
  all.delete(id);
  return [...all];
}
