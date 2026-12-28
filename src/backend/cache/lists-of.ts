/** The lists of records of a project, with how the values in them are calculated. */
import { isWhole } from '#backend/rules/whole-ids.ts';
import type { Calculation } from './calculation.ts';
import { Calculations } from './calculations.ts';
import { type Collections, collectionsOf } from './collections.ts';
import type { Defined } from './defined.ts';
import type { Declared } from './of-types.ts';
import type { Property } from './properties.ts';
import type { AddedProperties } from './record-properties.ts';
import type { Fault } from './wrong.ts';

/** What only takes the values of another property has the choices of that. */
function completed({ all, properties, ids }: Collections, defined: ReadonlyMap<string, Defined>): Collections {
  const byId = new Map(properties.map((one) => [one.id, one]));
  const own = (one: Property): Property => {
    const { choices, names } = byId.get(defined.get(one.id)?.copies ?? '') ?? {};
    return { ...one, ...(choices && { choices }), ...(names !== undefined && { names }) };
  };
  const ofEvent = (one: Property): Property => {
    const { ofRecord } = defined.get(one.id) ?? {};
    return ofRecord === undefined ? own(one) : { ...own(one), ofRecord };
  };
  const lists = Array.from(
    all,
    ([name, one]) => [name, { ...one, properties: one.properties.map(one.happened ? ofEvent : own) }] as const,
  );
  return { all: new Map(lists), properties: properties.map(own), ids };
}

interface Lists {
  readonly collections: Collections;
  /** How values are calculated, each behind those it asks about. */
  readonly calculations: readonly Calculation[];
  /** What is wrong with how a property is calculated. */
  readonly wrong: readonly (Fault & { readonly id: string; readonly name: string })[];
}

export function listsOf(declared: Omit<Declared, 'properties'>, properties: AddedProperties): Lists {
  const collections = collectionsOf({ ...declared, properties: properties.all });
  const groups = [
    ...declared.tag_groups.map((group) => ['', group] as const),
    ...declared.extensions.flatMap(({ id, tag_groups = [] }) => tag_groups.map((group) => [id, group] as const)),
  ];
  const { inOrder, wrong, defined } = new Calculations({ collections, properties, groups });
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
