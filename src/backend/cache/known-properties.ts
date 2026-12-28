/** Every property that the definition of a calculated one can name: Glopper's own, those that somebody adds, and tag groups. */
import { definitions, type ValueFrom } from '#backend/rules/definitions.ts';
import type { TagGroup } from '#backend/rules/shapes.ts';
import { wholeId } from '#backend/rules/whole-ids.ts';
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
  /** The tag groups of each extension, and those of the project with an empty one. */
  readonly groups: readonly (readonly [extension: string, group: TagGroup])[];
}

const knownFrom = (
  one: Pick<Added, 'name' | 'several' | 'of' | 'others'> & { readonly kind: string; readonly choices?: unknown },
  id: string,
  types: Known['types'],
): Known => ({
  id,
  name: one.name,
  kind: one.kind,
  types,
  several: one.several ?? [],
  names: one.kind === 'user' ? ['user'] : (one.of ?? []),
  others: one.others === true,
  hasChoices: one.choices !== undefined,
});

export const OF_GLOPPER: ReadonlyMap<string, Known> = new Map(
  definitions.properties.map((one) => [one.id, knownFrom(one, one.id, one.types)]),
);

/** Tags are saved. */
function knownGroup(group: TagGroup, id: string): Known {
  const types = Object.fromEntries(['asset', 'validation', 'tool'].map((type) => [type, 'saved' as const]));
  const several = group.several === true ? ['asset'] : [];
  return knownFrom({ name: group.name, kind: 'choice', several, choices: [] }, id, types);
}

/** By what somebody writes to name them. */
export function knownIn({ collections, properties, groups }: Around): ReadonlyMap<string, Known> {
  const idOf = (id: string) => collections.ids.property('', id);
  return new Map([
    ...groups.map(([extension, group]) => {
      const id = extension === '' ? group.id : wholeId(extension, group.id);
      return [id, knownGroup(group, idOf(id))] as const;
    }),
    ...properties.all.map((one) => [one.id, knownFrom(one, idOf(one.id), one.from)] as const),
    ...OF_GLOPPER,
  ]);
}
