/** One list of records, what a card shows of them, and how the properties of all lists look. */
import { idsOf } from '#backend/rules/lists.ts';
import { type Slots, slotsOf } from '#backend/rules/definitions.ts';
import { looksOf } from '#backend/rules/pills.ts';
import type { Kind } from './item.ts';
import { own } from './of-types.ts';
import { isForCards, isStatus, type Property } from './properties.ts';

/** What records are in order of. */
export const NAME = own('name');

export interface Collection {
  readonly name: string;
  readonly kinds: readonly Kind[];
  /** The types its records can have. */
  readonly types: readonly string[];
  /** Others have records of its kinds too, so it has only those of its types. */
  readonly isByType?: true;
  /** Those of its types that go through stages. */
  readonly staged?: readonly string[];
  /** Its types have statuses of their own, so they have only the status category in common. */
  readonly isMixed?: boolean;
  /** They are what happened to records, and no records themselves. */
  readonly happened?: true;
  /** The type whose words stand for all of them together, when there is one. */
  readonly called?: string;
  readonly properties: readonly Property[];
  /** What its items are in order of by themselves: their names, or when they happened. */
  readonly order: Property;
  /** What a card shows of each type, with what somebody adds among its facts. */
  readonly slots: Readonly<Record<string, Slots>>;
  /** Those that only a table shows too. */
  readonly inTable?: readonly string[];
  /** What a table calls the description, when it is a column of its own. */
  readonly column?: string;
}

/** Of those that somebody adds, a card shows what it nests under, and what looks the same on each: a pill, a user, a date or a bar. */
const onCards = (added: readonly Property[]) =>
  idsOf(added.filter((one) => !one.detailsOnly && (one.nests === true || isForCards(one))));

/** Gives the choices of a property the IDs they have in the project. */
export type Naming = (one: Property) => Property;

interface More {
  readonly added?: readonly Property[];
  /** What a validation or a tool asks a record for. Nothing else says that, so its card shows all of them. */
  readonly asked?: readonly Property[];
  /** What an extension has for the finer types of some of them. */
  readonly finer?: Readonly<Record<string, Property>>;
}

/** What each of these types says, with everything that stands in the place of one of its own. */
export const slotsFor = (types: readonly string[], { added = [], asked = [], finer = {} }: More): Collection['slots'] =>
  Object.fromEntries(
    types.map((type) => {
      const slots = slotsOf(type);
      const subtype = finer[type]?.id ?? slots.subtype;
      return [
        type,
        {
          ...slots,
          ...(subtype !== undefined && { subtype }),
          facts: [...(slots.facts ?? []), ...idsOf(asked), ...onCards(added)],
        },
      ];
    }),
  );

/** Each choice of these is a label from a fixed list. A status is not, and neither is a name. */
const isPills = (one: Property) => one.kind === 'choice' && !isStatus(one) && one.names !== true;

/** The same properties, those shown as pills with a color and an icon. */
export function withLooks(properties: readonly Property[], collections: readonly Collection[]): Property[] {
  const cards = collections.map((one) => idsOf(one.properties.filter(isPills)));
  const looks = looksOf(properties.filter(isPills), cards);
  return properties.map((property) => ({ ...property, ...looks.get(property.id) }));
}
