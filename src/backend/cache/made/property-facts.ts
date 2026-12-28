/** What a record says of its properties. */
import type { Facts, Own, Refers } from '#backend/cache/item.ts';
import { linkFacts, nameOfLink } from '#backend/cache/link-names.ts';
import type { Added } from '#backend/cache/added.ts';
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { Values } from '#backend/files/values.ts';
import { WAYS } from '#backend/rules/calculated.ts';
import { slotsOf } from '#backend/rules/definitions.ts';
import { fits, isFor } from '#backend/rules/properties.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';

type Value = string | number;

/** What kind of record it is. */
export interface Whose {
  readonly type: string;
  /** Such as its asset type. */
  readonly subtype?: string;
}

/** Which kind of its type it is, as a value of the property that says so. */
export function subtypeFacts({ type, subtype }: Whose): Facts {
  const { subtype: property } = slotsOf(type);
  return property === undefined || subtype === undefined ? {} : { [property]: subtype };
}

/** The IDs of what it has values for, and of each choice that an extension adds to a property of Glopper. */
export const namesIn = (values: Values, { withOwn }: AddedProperties): string[] => [
  ...Object.keys(values),
  ...withOwn.filter(({ grows }) => grows).flatMap(({ id }) => [values[id] ?? []].flat().map(String)),
];

/** Whether a property has such a choice. One of an extension that isn't here stays, and is shown by its ID. */
function suits(property: Added, value: Value, { subtype }: Whose, { whyWithout }: AddedProperties): boolean {
  const { choices, grows } = property;
  if (grows && whyWithout(extensionOf(String(value))) !== undefined) return true;
  const choice = typeof choices === 'object' ? choices.find(({ id }) => id === value) : undefined;
  return fits(property, value) && (!choice || isFor(choice, subtype));
}

/** The properties that such a record has values for. One that doesn't fit is a problem, and nothing to show. */
const valuesIn = (values: Values, whose: Whose, added: AddedProperties): [Added, Value[]][] =>
  added.withOwn.flatMap((property): [Added, Value[]][] => {
    const { id, kind, types, calculated = [], several = [], fixed } = property;
    const { type } = whose;
    const said = [values[id] ?? []].flat();
    if (said.length === 0 || !isFor(property, whose.subtype)) return [];
    if (!types.includes(type) || calculated.includes(type) || (said.length > 1 && !several.includes(type))) return [];
    if (fixed !== undefined) return said.length > 0 ? [[property, said.map(String)]] : [];
    const fitting = [...new Set(said)].filter((value) => suits(property, value, whose, added));
    // There is nothing to show of a number that is 0
    const isNothing = kind === 'number' && fitting.every((value) => value === 0);
    return isNothing || fitting.length === 0 ? [] : [[property, fitting]];
  });

const isOfRecords = ({ kind }: Added) => kind === 'user' || kind === 'record';

const factOf = ({ kind }: Added, value: Value): Value => (kind === 'date-time' ? new Date(value).getTime() : value);

/** By the IDs that properties and choices have in the project. Of users and records, only all of them together can say who is there. */
export const addedFacts = (values: Values, whose: Whose, setup: Setup): Facts =>
  Object.fromEntries(
    valuesIn(values, whose, setup.properties)
      .filter(([property]) => !isOfRecords(property))
      .flatMap(([property, all]): (readonly [string, readonly Value[]])[] => {
        if (property.kind === 'link') return Object.entries(linkFacts(property.id, all.map(String)));
        return [[property.id, all.map((value) => factOf(property, value))]];
      }),
  );

/** Those it sits under, by the way it does. */
export const parentsOf = (values: Values, whose: Whose, { properties }: Pick<Setup, 'properties'>): Own['names'] =>
  Object.fromEntries(
    valuesIn(values, whose, properties).flatMap(([{ id }, all]) => (WAYS.has(id) ? [[id, all.map(String)]] : [])),
  );

/** The other users and records it names. */
export const refersOf = (values: Values, whose: Whose, setup: Setup): Refers[] =>
  addedRefers(values, whose, setup).filter(({ property }) => !WAYS.has(property));

/** All of them. */
export const addedRefers = (values: Values, whose: Whose, { properties }: Pick<Setup, 'properties'>): Refers[] =>
  valuesIn(values, whose, properties)
    .filter(([property]) => isOfRecords(property))
    .map(([{ id, name, of = ['user'], others }, all]) => ({
      property: id,
      called: name,
      of,
      others: others === true,
      all: all.map(String),
    }));

/** Whoever looks for something can't see how a date is saved. */
const WORDS: ReadonlySet<Added['kind']> = new Set(['text', 'number', 'share', 'link']);

/** What they say in words or numbers, of a link its address and its name. The names of choices are looked for elsewhere. */
export const addedWords = (values: Values, whose: Whose, { properties }: Pick<Setup, 'properties'>): string[] =>
  valuesIn(values, whose, properties).flatMap(([{ kind }, all]) => {
    const said = WORDS.has(kind) ? all.map(String) : [];
    return kind === 'link' ? said.concat(said.map(nameOfLink)) : said;
  });
