/** Which records are forks of one another. */
import type { Database } from './database.ts';
import { inSql, WORK } from './item.ts';

const originOf = (db: Database, id: string): string | undefined =>
  db.all<[string]>(
    "select value from facts where property = 'origin' and n = (select n from items where id = ?)",
    id,
  )[0]?.[0];

const forksOf = (db: Database, id: string): string[] =>
  db
    .all<[string]>(
      `select id from items join facts using (n) where facts.kind in ${inSql(WORK)} and property = 'origin' and value = ?
        order by sort, id`,
      id,
    )
    .map(([fork]) => fork);

/** All that go back to the same record, without this one. None goes back to itself, since the cache lets go of such an origin. */
export function familyOf(db: Database, id: string): string[] {
  let first = id;
  for (let origin = originOf(db, id); origin !== undefined; origin = originOf(db, origin)) first = origin;
  const all = [first];
  for (const one of all) all.push(...forksOf(db, one));
  return all.filter((one) => one !== id);
}
