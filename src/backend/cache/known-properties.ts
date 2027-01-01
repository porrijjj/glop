/** Every property that the definition of a calculated one can name: Glopper's own and those that somebody adds. */
import { BROUGHT, definitions, saysFor, typesWith, type ValueFrom } from '#backend/rules/definitions.ts';
import { recordsOf } from '#backend/rules/type-names.ts';
import { isWhole } from '#backend/rules/whole-ids.ts';
import type { Collections } from './collections.ts';
import type { Added } from './added.ts';
import type { AddedProperties } from './record-properties.ts';

/** A property that something can name, whoever has it. */
export interface Known {
  /** Its ID in the project. */
  readonly id: string;
  readonly name: string;
  readonly kind: string;
  readonly types: Readonly<Record<string, ValueFrom>>;
  readonly several: readonly string[];
  /** The types of records that it names. */
  readonly names: readonly string[];
  readonly others: boolean;
  readonly hasChoices: boolean;
  /** Whether records nest under the one that they name in it. */
  readonly nests: boolean;
}

export interface Around {
  readonly collections: Collections;
  readonly properties: Pick<AddedProperties, 'all' | 'whyWithout' | 'isStrange' | 'isNeeded'>;
}

const knownFrom = (
  one: Pick<Added, 'id' | 'name' | 'several' | 'of' | 'others' | 'nests'> & {
    readonly kind: string;
    readonly choices?: unknown;
  },
  types: Known['types'],
): Known => ({
  id: one.id,
  name: one.name,
  kind: one.kind,
  types,
  several: one.several ?? [],
  names: one.kind === 'user' ? ['user'] : (one.of ?? []),
  others: one.others === true,
  hasChoices: one.choices !== undefined,
  nests: one.nests === true,
});

export const OF_GLOPPER: ReadonlyMap<string, Known> = new Map(
  definitions.properties.map((one) => [one.id, knownFrom(one, one.types)]),
);

/** What says which finer type a record of an extension is of. */
const ofFiner = ({ properties, subtypes }: Collections) =>
  Array.from(subtypes, ([type, id]) => ({ type, its: properties.find((one) => one.id === id) })).flatMap(
    ({ type, its }) => (its && isWhole(its.id) ? [[its.id, knownFrom(its, { [type]: 'saved' })] as const] : []),
  );

/** By what somebody writes to name them. */
export const knownIn = ({ collections, properties }: Around): ReadonlyMap<string, Known> =>
  new Map([
    ...ofFiner(collections),
    ...properties.all.map((one) => [one.id, knownFrom(one, one.from)] as const),
    ...definitions.properties.map((one) => [one.id, knownFrom(one, typesWith(one, properties.all))] as const),
  ]);

/** What others can name and be counted as, besides the types that extensions bring. */
const RECORDS = definitions.types
  .filter(({ happened, document }) => happened !== true && document !== true)
  .map(({ id }) => id);
export const ALL = [...RECORDS, BROUGHT];
export const many = (types: readonly string[]) =>
  types.map((type) => (type === BROUGHT ? 'records of other types' : recordsOf(type))).join(' or ');

/** The types of records that have a property, also as one word for all that extensions bring. */
export const having = ({ types }: Pick<Known, 'types'>) => [
  ...ALL.filter((one) => one in types),
  ...Object.keys(types).filter(isWhole),
];
/** Whether records of any of these types have it. Of all that extensions bring, some can. */
export const canHave = (property: Pick<Known, 'types'>, types: readonly string[]) =>
  types.some(
    (type) => saysFor(property.types, type) !== undefined || (type === BROUGHT && having(property).some(isWhole)),
  );
