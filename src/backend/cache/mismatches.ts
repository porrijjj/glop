/** Whether a record and the work under it say the same about where they stand. Nobody has to correct that, so it is only ever a remark. */
import { type Category, categoryOfAll, isOver } from '#backend/rules/category.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { type Database } from './database.ts';
import { LISTED, listed } from './naming.ts';

const CATEGORY = 'status-category';
const withCategory = definitions.properties.find(({ id }) => id === CATEGORY)?.types ?? {};
/** The ways to sit under a record that stands somewhere itself. A user has work too, and no status category. */
const WAYS = listed(definitions.parents.filter(({ parent }) => parent in withCategory).map(({ id }) => id));

/** What one record says to those it sits under. */
interface Says {
  readonly category: string | undefined;
  readonly above: ReadonlySet<string>;
}
export type Standing = ReadonlyMap<string, Says>;

/** What each of these says right now, also when that is nothing because there is no such record. */
export function standingOf(db: Database, ids: readonly string[]): Standing {
  const some = listed(ids);
  const categories = new Map(
    db.all<[string, string]>(
      `select id, value from items join facts using (n) where id in ${LISTED} and property = ?`,
      some,
      CATEGORY,
    ),
  );
  const above = Map.groupBy(
    db.all<[string, string]>(
      `select id, named from items join naming using (n) where id in ${LISTED} and property in ${LISTED}`,
      some,
      WAYS,
    ),
    ([id]) => id,
  );
  const says = (id: string): Says => ({
    category: categories.get(id),
    above: new Set(above.get(id)?.map(([, named]) => named)),
  });
  return new Map(ids.map((id) => [id, says(id)]));
}

/** The records for which it is something else now, since they or what is or was under them changed. */
function concerned(before: Standing, now: Standing): Set<string> {
  const all = new Set<string>();
  for (const [id, was] of before) {
    const is = now.get(id) ?? was;
    const isMoved = was.category !== is.category;
    if (isMoved) all.add(id);
    for (const one of isMoved ? was.above.union(is.above) : was.above.symmetricDifference(is.above)) all.add(one);
  }
  return all;
}

/** What an item has for a property, as a column. */
const valueOf = (property: string) => `(select value from facts where n = items.n and property = '${property}')`;

type Row = readonly [id: string, type: string, name: string, status: string, category: Category];

/** Each record for which it is something else since `before`, and whose work says something else than it does itself. */
export function mismatchesSince(
  db: Database,
  before: Standing,
): { id: string; type: string; name: string; status: string; work: NonNullable<ReturnType<typeof categoryOfAll>> }[] {
  const rows = db.all<Row>(
    `select id, type, name, ${valueOf('status')}, ${valueOf(CATEGORY)} from items
      where id in ${LISTED} and kind <> 'deleted' and type is not null order by sort, id`,
    listed(concerned(before, standingOf(db, [...before.keys()]))),
  );
  return rows.flatMap(([id, type, name, status, category]) => {
    const under = db.all<[Category]>(
      `select distinct value from naming join facts using (n)
        where naming.property in ${LISTED} and named = ? and facts.property = ?`,
      WAYS,
      id,
      CATEGORY,
    );
    const work = categoryOfAll(under.map(([one]) => one));
    const isSame = work === undefined || work === category || (work === 'done' && isOver(category));
    return isSame ? [] : [{ id, type, name, status, work }];
  });
}
