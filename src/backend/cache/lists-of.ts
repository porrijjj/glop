/** The lists of records of a project, with how the values in them are calculated. */
import { standings } from '#backend/rules/definitions.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import type { Calculation } from './calculation.ts';
import { Calculations } from './calculations.ts';
import { type Collections, collectionsOf } from './collections.ts';
import type { Defined } from './defined.ts';
import type { Declared } from './of-types.ts';
import { isForTables, isStatus, type Property } from './properties.ts';
import type { AddedProperties } from './record-properties.ts';
import type { Fault } from './wrong.ts';

/** Whether it says where others stand. A card has only the status of its own record, so that has room only in a table. */
const isOfOthers = (one: Property) => isStatus(one) && !standings.has(one.id);

/** What only takes the values of another property has the choices of that. */
function completed({ all, properties, ...others }: Collections, defined: ReadonlyMap<string, Defined>): Collections {
  const byId = new Map(properties.map((one) => [one.id, one]));
  const own = (one: Property): Property => {
    const { choices, names } = byId.get(defined.get(one.id)?.copies ?? '') ?? {};
    const whole = { ...one, ...(choices && { choices }), ...(names !== undefined && { names }) };
    if (!isOfOthers(whole)) return whole;
    const { color: _, icon: __, ...plain } = whole; // those are for pills
    return plain;
  };
  const idsOf = (some: readonly Property[], is: (one: Property) => boolean) =>
    some.filter((one) => one.detailsOnly !== true && is(own(one))).map(({ id }) => id);
  const ofOthers = new Set(idsOf(properties, isOfOthers));
  const ofEvent = (one: Property): Property => {
    const { ofRecord } = defined.get(one.id) ?? {};
    return ofRecord === undefined ? own(one) : { ...own(one), ofRecord };
  };
  const lists = Array.from(
    all,
    ([name, one]) =>
      [
        name,
        {
          ...one,
          properties: one.properties.map(one.happened ? ofEvent : own),
          slots: Object.fromEntries(
            Object.entries(one.slots).map(([type, { facts = [], ...slots }]) => [
              type,
              { ...slots, facts: facts.filter((id) => !ofOthers.has(id)) },
            ]),
          ),
          inTable: idsOf(one.properties, (property) => isOfOthers(property) || isForTables(property)),
        },
      ] as const,
  );
  return { all: new Map(lists), properties: properties.map(own), ...others };
}

interface Lists {
  readonly collections: Collections;
  /** How values are calculated, each behind those it asks about. */
  readonly calculations: readonly Calculation[];
  /** What is wrong with how a property is calculated. */
  readonly wrong: readonly (Fault & { readonly id: string; readonly name: string })[];
}

export function listsOf(declared: Omit<Declared, 'properties'>, properties: AddedProperties): Lists {
  const collections = collectionsOf({ ...declared, properties: properties.withOwn });
  const { inOrder, wrong, defined } = new Calculations({ collections, properties });
  return {
    collections: completed(collections, defined),
    calculations: inOrder,
    wrong: properties.all.flatMap(({ id, name }) => {
      const fault = wrong.get(id);
      return fault ? { id, name, ...fault } : [];
    }),
  };
}

/** What the project itself has to correct. That of an extension is for whoever makes it. */
export const ofProject = ({ wrong }: Lists) => wrong.filter(({ id, isSaid }) => !isWhole(id) && isSaid !== true);
