/** What only several records together can say: what sits under what, and who has what to do. */
import { calculate, type Row, type Rows } from '#backend/rules/calculated.ts';
import { ID } from '#backend/files/ids.ts';
import { leadsBack, turns, walk } from '#backend/rules/graph.ts';
import { type Known, nest, whyNotHeld } from '#backend/rules/nesting.ts';
import { PROJECT_GUIDES } from '#backend/files/guide.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import type { Facts, Own } from './item.ts';

export interface Told extends Own {
  readonly id: string;
  /** None while its file can't be read. */
  readonly type: string | undefined;
}

export interface Worked {
  readonly facts: Facts;
  /** What is wrong with the names in its file. */
  readonly refused: readonly string[];
}

/** What a user has to do: the newest of it, and whether any of it is in progress. */
export interface Works {
  readonly newest: readonly string[];
  readonly isWorking: boolean;
}

/** What each fork comes from, as long as that doesn't lead back to it. */
function originsOf(records: ReadonlyMap<string, Told>, refuse: (id: string, why: string) => void) {
  const origins = new Map([...records].flatMap(([id, { origin }]) => (origin === undefined ? [] : [[id, origin]])));
  for (const turn of walk(new Map(Array.from(origins, ([id, origin]) => [id, [origin]]))).loops.flatMap(turns)) {
    const [id = ''] = turn;
    refuse(id, leadsBack(turn.map((one) => records.get(one)?.name ?? one)));
    origins.delete(id);
  }
  return origins;
}

/** The users and records that a record holds for its properties, and what is wrong with the others. */
function heldBy({ refers = [] }: Told, own: Known, known: ReadonlyMap<string, Known>) {
  const refused: string[] = [];
  const facts = refers.map(({ property, called, of, others, all, whyNoGuides }) => {
    const held = all.filter((named) => {
      if (whyNoGuides !== undefined && !known.has(named) && extensionOf(named) === PROJECT_GUIDES) {
        refused.push(`Cannot look up ${own.name}'s guides because ${whyNoGuides}`);
        return false;
      }
      if (others && !known.has(named) && !ID.test(named)) return true; // the name of somebody else
      const why = whyNotHeld(own, named, known.get(named), { called, of });
      if (why !== undefined) refused.push(why);
      return why === undefined;
    });
    return [property, held] as const;
  });
  return { facts: Object.fromEntries(facts.filter(([, held]) => held.length > 0)), refused: [...new Set(refused)] };
}

/** Of the records that are wanted. The others have to be all that these name. `worksOf` is asked about users. */
export function workedOut(
  records: ReadonlyMap<string, Told>,
  wanted: ReadonlySet<string>,
  worksOf: (user: string) => Works,
): Map<string, Worked> {
  const known = new Map(
    Array.from(records, ([id, { name, type, isDeleted = false }]) => [
      id,
      { name, isDeleted, ...(type !== undefined && { type }) },
    ]),
  );
  const { under, refused } = nest(known, new Map(Array.from(records, ([id, { names }]) => [id, names])));
  const rows: Rows = new Map(
    Array.from(records, ([id, { type, row }]): [string, Row] => [
      id,
      { id, ...(type !== undefined && { type }), ...row },
    ]),
  );
  const values = calculate(rows, under, wanted, (user) => worksOf(user).isWorking);
  const origins = originsOf(records, (id, why) => refused.set(id, [...(refused.get(id) ?? []), why]));
  return new Map(
    Array.from(values, ([id, own]) => {
      const origin = origins.get(id);
      const [told, itself] = [records.get(id), known.get(id)];
      const held = told && itself ? heldBy(told, itself, known) : { facts: {}, refused: [] };
      const facts = {
        ...held.facts,
        ...own,
        works: told?.type === 'user' ? worksOf(id).newest : [],
        ...(origin !== undefined && { origin }),
      };
      return [id, { facts, refused: [...(refused.get(id) ?? []), ...held.refused] }];
    }),
  );
}
