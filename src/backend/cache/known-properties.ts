/** Every property that the definition of a calculated one can name: Glopper's own and those that somebody adds. */
import { definitions, type ValueFrom } from '#backend/rules/definitions.ts';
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
}

export interface Around {
  readonly collections: Collections;
  readonly properties: Pick<AddedProperties, 'all' | 'whyWithout' | 'isStrange'>;
}

const knownFrom = (
  one: Pick<Added, 'id' | 'name' | 'several' | 'of' | 'others'> & { readonly kind: string; readonly choices?: unknown },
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
});

export const OF_GLOPPER: ReadonlyMap<string, Known> = new Map(
  definitions.properties.map((one) => [one.id, knownFrom(one, one.types)]),
);

/** By what somebody writes to name them. */
export const knownIn = ({ properties }: Pick<Around, 'properties'>): ReadonlyMap<string, Known> =>
  new Map([...properties.all.map((one) => [one.id, knownFrom(one, one.from)] as const), ...OF_GLOPPER]);
