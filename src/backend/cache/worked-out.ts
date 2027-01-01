/** What only several records together can say: what sits under what, and who has what to do. */
import { calculate, type Row, type Rows } from '#backend/rules/calculated.ts';
import { ID } from '#backend/files/ids.ts';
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

/** The records that have this one, by the property they say so for. Only of what holds for both. */
export type Holding = Readonly<Record<string, readonly string[]>>;

/** What a user has to do: the newest of it, and whether any of it is in progress. */
export interface Works {
  readonly newest: readonly string[];
  readonly isWorking: boolean;
}

/** The users and records that a record holds for its properties, and what is wrong with the others. */
function heldBy({ id, refers = [] }: Told, own: Known, known: ReadonlyMap<string, Known>, holding: Holding) {
  const refused: string[] = [];
  const facts = refers.map(({ property, called, of, others, all, whyNoGuides, isFromText }) => {
    if (isFromText) return [property, all.filter((one) => one !== id && known.get(one)?.isDeleted === false)] as const;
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
  const all = new Map(facts);
  for (const [property, others] of Object.entries(holding))
    all.set(property, [...new Set([...(all.get(property) ?? []), ...others])]);
  return { facts: Object.fromEntries([...all].filter(([, held]) => held.length > 0)), refused: [...new Set(refused)] };
}

/** What some records are worked out from. */
export interface From {
  /** Those that are wanted, with all that they name. */
  readonly records: ReadonlyMap<string, Told>;
  readonly wanted: ReadonlySet<string>;
  /** Who has each of those that are wanted. */
  readonly holds: ReadonlyMap<string, Holding>;
}

/** `worksOf` is asked about users. */
export function workedOut({ records, wanted, holds }: From, worksOf: (user: string) => Works): Map<string, Worked> {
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
  return new Map(
    Array.from(values, ([id, own]) => {
      const [told, itself] = [records.get(id), known.get(id)];
      const held = told && itself ? heldBy(told, itself, known, holds.get(id) ?? {}) : { facts: {}, refused: [] };
      const facts = {
        ...held.facts,
        ...own,
        works: told?.type === 'user' ? worksOf(id).newest : [],
        ...(told?.uses && { uses: told.uses }),
      };
      return [id, { facts, refused: [...(refused.get(id) ?? []), ...held.refused] }];
    }),
  );
}
