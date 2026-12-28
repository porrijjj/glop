/** What a record says of its properties. */
import type { Facts, Own, Refers } from '#backend/cache/item.ts';
import { linkFacts, nameOfLink } from '#backend/cache/link-names.ts';
import type { Added } from '#backend/cache/added.ts';
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import type { Setup } from '#backend/cache/setup.ts';
import type { Values } from '#backend/files/values.ts';
import { WAYS } from '#backend/rules/calculated.ts';
import { fits } from '#backend/rules/properties.ts';

type Value = string | number;

/** The properties that a record of this type has values for. One that doesn't fit is a problem, and nothing to show. */
const valuesIn = (values: Values, type: string, { withOwn }: AddedProperties): [Added, Value[]][] =>
  withOwn.flatMap((property): [Added, Value[]][] => {
    const { id, kind, types, calculated = [], several = [], fixed } = property;
    const said = [values[id] ?? []].flat();
    if (!types.includes(type) || calculated.includes(type) || (said.length > 1 && !several.includes(type))) return [];
    if (fixed !== undefined) return said.length > 0 ? [[property, said.map(String)]] : [];
    const fitting = [...new Set(said)].filter((value) => fits(property, value));
    // There is nothing to show of a number that is 0
    const isNothing = kind === 'number' && fitting.every((value) => value === 0);
    return isNothing || fitting.length === 0 ? [] : [[property, fitting]];
  });

const isOfRecords = ({ kind }: Added) => kind === 'user' || kind === 'record';

function factOf({ id, kind }: Added, value: Value, { collections: { ids } }: Setup): Value {
  if (kind === 'choice') return ids.choice('', id, String(value));
  return kind === 'date-time' ? new Date(value).getTime() : value;
}

/** By the IDs that properties and choices have in the project. Of users and records, only all of them together can say who is there. */
export const addedFacts = (values: Values, type: string, setup: Setup): Facts =>
  Object.fromEntries(
    valuesIn(values, type, setup.properties)
      .filter(([property]) => !isOfRecords(property))
      .flatMap(([property, all]): (readonly [string, readonly Value[]])[] => {
        const id = setup.collections.ids.property('', property.id);
        if (property.kind === 'link') return Object.entries(linkFacts(id, all.map(String)));
        return [[id, all.map((value) => factOf(property, value, setup))]];
      }),
  );

/** Those it sits under, by the way it does. */
export const parentsOf = (values: Values, type: string, { properties }: Pick<Setup, 'properties'>): Own['names'] =>
  Object.fromEntries(
    valuesIn(values, type, properties).flatMap(([{ id }, all]) => (WAYS.has(id) ? [[id, all.map(String)]] : [])),
  );

/** The other users and records it names. */
export const refersOf = (values: Values, type: string, setup: Setup): Refers[] =>
  addedRefers(values, type, setup).filter(({ property }) => !WAYS.has(property));

/** All of them. */
export const addedRefers = (values: Values, type: string, { properties, collections: { ids } }: Setup): Refers[] =>
  valuesIn(values, type, properties)
    .filter(([property]) => isOfRecords(property))
    .map(([{ id, name, of = ['user'], others }, all]) => ({
      property: ids.property('', id),
      called: name,
      of,
      others: others === true,
      all: all.map(String),
    }));

/** Whoever looks for something can't see how a date is saved. */
const WORDS: ReadonlySet<Added['kind']> = new Set(['text', 'number', 'share', 'link']);

/** What they say in words or numbers, of a link its address and its name. The names of choices are looked for elsewhere. */
export const addedWords = (values: Values, type: string, { properties }: Pick<Setup, 'properties'>): string[] =>
  valuesIn(values, type, properties).flatMap(([{ kind }, all]) => {
    const said = WORDS.has(kind) ? all.map(String) : [];
    return kind === 'link' ? said.concat(said.map(nameOfLink)) : said;
  });
