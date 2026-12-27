/** What only several records together can say: what sits under what, how much of it is done, and who has what to do. */
import { calculate, openWork, type Row, type Rows } from '#backend/rules/calculated.ts';
import { ID } from '#backend/files/ids.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { leadsBack, turns, walk } from '#backend/rules/graph.ts';
import { type Known, nest, type Parents, whyNotHeld } from '#backend/rules/nesting.ts';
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

/** How much of the open work of a user is named. How much there is, is a property. */
const FEW = 3;

const numbers = new Set(definitions.calculated.filter(({ kind }) => kind === 'number').map(({ id }) => id));

/** Nobody looks for the records with none of something, so that is the same as saying nothing. */
const said = (values: Facts): Facts =>
  Object.fromEntries(Object.entries(values).filter(([id, value]) => value !== 0 || !numbers.has(id)));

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

/** The ways to sit under a record that nothing calculates a property from. */
const PLAIN = definitions.parents.filter(({ id }) => !definitions.calculated.some((property) => property.id === id));

/** What a record sits under, by the field that says so. */
const parentsIn = (type: string | undefined, parents: Parents = {}): Facts =>
  Object.fromEntries(
    PLAIN.flatMap(({ id, children }) => {
      const field = children.find((child) => child.type === type)?.as;
      const own = parents[id];
      return field !== undefined && own ? [[field, own] as const] : [];
    }),
  );

/** The users and records that a record holds for its properties, and what is wrong with the others. */
function heldBy({ refers = [] }: Told, own: Known, known: ReadonlyMap<string, Known>) {
  const refused: string[] = [];
  const facts = refers.map(({ property, called, of, others, all }) => {
    const held = all.filter((named) => {
      if (others && !known.has(named) && !ID.test(named)) return true; // the name of somebody else
      const why = whyNotHeld(own, named, known.get(named), { called, of });
      if (why !== undefined) refused.push(why);
      return why === undefined;
    });
    return [property, held] as const;
  });
  return { facts: Object.fromEntries(facts.filter(([, held]) => held.length > 0)), refused };
}

/** Of the records that are wanted. The others have to be all that these name, and all that name them. */
export function workedOut(records: ReadonlyMap<string, Told>, wanted: ReadonlySet<string>): Map<string, Worked> {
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
  const values = calculate(rows, under, wanted);
  const works = openWork(rows, under);
  const origins = originsOf(records, (id, why) => refused.set(id, [...(refused.get(id) ?? []), why]));
  return new Map(
    Array.from(values, ([id, own]) => {
      const origin = origins.get(id);
      const [told, itself] = [records.get(id), known.get(id)];
      const held = told && itself ? heldBy(told, itself, known) : { facts: {}, refused: [] };
      const facts = {
        ...held.facts,
        ...said(own),
        ...parentsIn(told?.type, under.get(id)),
        works: works.get(id)?.slice(0, FEW) ?? [],
        ...(origin !== undefined && { origin }),
      };
      return [id, { facts, refused: [...(refused.get(id) ?? []), ...held.refused] }];
    }),
  );
}
