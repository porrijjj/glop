/** The records of some types, no more than somebody asks for. */
import { BROUGHT } from '#backend/rules/definitions.ts';
import type { Database } from './database.ts';
import { byKey } from './order.ts';

interface Wanted {
  readonly types: readonly string[];
  /** All of these have to be in the name. */
  readonly words: readonly string[];
  /** The IDs of those to leave out. */
  readonly without: readonly string[];
  readonly take: number;
}

const OF_TYPE = `from items where type = ? and kind not in ('activity', 'deleted')
  and id not in (select value from json_each(?))
  and not exists (select 1 from json_each(?) where instr(called, value) = 0)`;

/** The IDs of the first records of these types in the order of their names, and how many there are. It reads no others. */
export function recordsOf(db: Database, { types, words, without, take }: Wanted) {
  const own = types.filter((type) => type !== BROUGHT);
  const brought = types.includes(BROUGHT)
    ? db.all<[string]>("select distinct type from items where kind = 'brought' and type is not null").flat()
    : [];
  const asked = [...new Set([...own, ...brought])].map((type) => [
    type,
    JSON.stringify(without),
    JSON.stringify(words),
  ]);
  const first = asked.flatMap((one) =>
    db.all<[string, string]>(`select sort, id ${OF_TYPE} order by sort, id limit ?`, ...one, take),
  );
  return {
    ids: first
      .toSorted(([one, a], [other, b]) => byKey(one, other) || byKey(a, b))
      .slice(0, take)
      .map(([, id]) => id),
    count: asked.reduce((sum, one) => sum + Number(db.one(`select count(*) ${OF_TYPE}`, ...one)), 0),
  };
}
