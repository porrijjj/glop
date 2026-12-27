/** What an epic, a task or an asset says of the properties that its project and extensions add. */
import type { Facts, Refers } from '#backend/cache/item.ts';
import type { Added, AddedProperties } from '#backend/cache/record-properties.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { Asset, Task } from '#backend/files/formats.ts';
import { TAGS } from '#backend/files/places.ts';
import { isLostIn } from '#backend/files/read.ts';
import { fits, valueProblems } from '#backend/rules/properties.ts';
import { eachOnce, type Sentence } from '#backend/rules/sentence.ts';
import { projectTagProblems } from '#backend/rules/tags.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';

type Values = Task['properties'];
type Value = string | number;

/** The properties that a record of this type has values for. One that doesn't fit is a problem, and nothing to show. */
const valuesIn = (values: Values, type: string, { all }: AddedProperties): [Added, Value[]][] =>
  all.flatMap((property): [Added, Value[]][] => {
    const { id, kind, types, several = [], fixed } = property;
    const said = [values[id] ?? []].flat();
    if (!types.includes(type) || (said.length > 1 && !several.includes(type))) return [];
    if (fixed !== undefined) return said.length > 0 ? [[property, said.map(String)]] : [];
    const fitting = [...new Set(said)].filter((value) => fits(property, value));
    // There is nothing to show of a number that is 0
    const isNothing = kind === 'number' && fitting.every((value) => value === 0);
    return isNothing || fitting.length === 0 ? [] : [[property, fitting]];
  });

const isOfRecords = ({ kind }: Added) => kind === 'user' || kind === 'record';

/** What a link is called: the last part of its address, and a number like that of a pull request. */
export function nameOfLink(address: string): string {
  const { host, pathname, search } = new URL(address);
  const last = pathname.split('/').findLast((part) => part !== '') ?? host;
  if (/^\d+$/u.test(last)) return `#${last}`;
  try {
    return decodeURIComponent(last) + search;
  } catch {
    return last + search;
  }
}

function factOf({ id, kind }: Added, value: Value, { collections: { ids } }: Setup): Value {
  if (kind === 'choice') return ids.choice('', id, String(value));
  if (kind === 'link') return nameOfLink(String(value));
  return kind === 'date-time' ? new Date(value).getTime() : value;
}

/** By the IDs that properties and choices have in the project. Of users and records, only all of them together can say who is there. */
export const addedFacts = (values: Values, type: string, setup: Setup): Facts =>
  Object.fromEntries(
    valuesIn(values, type, setup.properties)
      .filter(([property]) => !isOfRecords(property))
      .map(([property, all]) => [
        setup.collections.ids.property('', property.id),
        all.map((value) => factOf(property, value, setup)),
      ]),
  );

/** The users and records it names. */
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

/** The addresses behind its links, and behind others it has. */
export function addedLinks(
  values: Values,
  type: string,
  { properties, collections: { ids } }: Setup,
  others: Readonly<Record<string, readonly string[]>> = {},
) {
  const own = valuesIn(values, type, properties).filter(([{ kind }]) => kind === 'link');
  const links = {
    ...Object.fromEntries(own.map(([{ id }, all]) => [ids.property('', id), all.map(String)])),
    ...others,
  };
  return Object.keys(links).length > 0 ? { links } : {};
}

/** Whoever looks for something can't see how a date is saved. */
const WORDS: ReadonlySet<Added['kind']> = new Set(['text', 'number', 'share', 'link']);

/** What they say in words or numbers, of a link its address and its name. The names of choices are looked for elsewhere. */
export const addedWords = (values: Values, type: string, { properties }: Pick<Setup, 'properties'>): string[] =>
  valuesIn(values, type, properties).flatMap(([{ kind }, all]) => {
    const said = WORDS.has(kind) ? all.map(String) : [];
    return kind === 'link' ? said.concat(said.map(nameOfLink)) : said;
  });

const wrongValues = (values: Values, type: string, { all, whyWithout }: AddedProperties): string[] =>
  valueProblems(values, { type, properties: all, isHere: (extension) => whyWithout(extension) === undefined });

/** Values of extensions that the project doesn't need stay as they are, and this is all that says so. */
const strangeValues = (values: Values, { whyWithout, isStrange }: AddedProperties): Sentence[] =>
  [...new Set(Object.keys(values).map(extensionOf))].flatMap((extension) =>
    extension !== '' && isStrange(extension) ? (whyWithout(extension) ?? []) : [],
  );

/** What somebody has to correct. Until then such a value stays saved, isn't shown, and stops nothing else. */
export const valuesProblems = (values: Values, type: string, added: AddedProperties): Sentence[] => [
  ...wrongValues(values, type, added),
  ...strangeValues(values, added),
];

/** What is wrong with what an asset says about its tags and other properties. Without its extension nobody knows its tags, and that comes first. */
export const saidProblems = (
  { project_tags, properties }: Pick<Asset, 'project_tags' | 'properties'>,
  { tags, unknown }: ExtensionHere,
  { properties: added, lost }: Pick<Setup, 'properties' | 'lost'>,
): Sentence[] => {
  // A tag that isn't here can be in a file that nobody can read
  const isKnown = (id: string) => !isLostIn(lost, TAGS) || tags.tags.some((tag) => tag.id === id);
  return eachOnce([
    ...(unknown === undefined ? projectTagProblems(tags, { project_tags: project_tags.filter(isKnown) }) : [unknown]),
    ...valuesProblems(properties, 'asset', added),
  ]);
};
