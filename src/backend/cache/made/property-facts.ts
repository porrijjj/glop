/** What an epic, a task or an asset says of the properties that its project and extensions add. */
import type { Facts } from '#backend/cache/item.ts';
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

/** The properties that a record of this type has a value for. One that doesn't fit is a problem, and nothing to show. */
const valuesIn = (values: Values, type: string, { all }: AddedProperties): [Added, string | number][] =>
  all.flatMap((property): [Added, string | number][] => {
    const value = values[property.id];
    if (value === undefined || !property.types.includes(type)) return [];
    if (property.fixed !== undefined) return [[property, String(value)]];
    // There is nothing to show of a number that is 0
    return fits(property, value) && !(property.kind === 'number' && value === 0) ? [[property, value]] : [];
  });

/** By the IDs that properties and choices have in the project. */
export const addedFacts = (values: Values, type: string, { properties, collections: { ids } }: Setup): Facts =>
  Object.fromEntries(
    valuesIn(values, type, properties).map(([{ id, kind }, value]) => [
      ids.property('', id),
      kind === 'choice' ? ids.choice('', id, String(value)) : value,
    ]),
  );

/** What they say in words or numbers. The names of choices are looked for elsewhere. */
export const addedWords = (values: Values, type: string, { properties }: Pick<Setup, 'properties'>): string[] =>
  valuesIn(values, type, properties).flatMap(([{ kind }, value]) =>
    kind === 'choice' || kind === 'date' ? [] : String(value),
  );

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
