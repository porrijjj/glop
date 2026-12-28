/** What is wrong with what an epic, a task or an asset says of the properties that its project and extensions add. */
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import { TAGS } from '#backend/files/places.ts';
import { isLostIn, type SavedAsset } from '#backend/files/read.ts';
import { type Values, valuesOf } from '#backend/files/values.ts';
import { valueProblems } from '#backend/rules/properties.ts';
import { eachOnce, type Sentence } from '#backend/rules/sentence.ts';
import { projectTagProblems } from '#backend/rules/tags.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';

const wrongValues = (values: Values, type: string, { withOwn, whyWithout }: AddedProperties): string[] =>
  valueProblems(values, { type, properties: withOwn, isHere: (extension) => whyWithout(extension) === undefined });

/** Values of extensions that the project doesn't need stay as they are, and this is all that says so. */
const strangeValues = (values: Values, { whyWithout, isStrange }: AddedProperties): Sentence[] =>
  [...new Set(Object.keys(values).map(extensionOf))].flatMap((extension) =>
    extension !== '' && isStrange(extension) ? (whyWithout(extension) ?? []) : [],
  );

/** What somebody has to correct. Until then such a value stays saved, isn't shown, and stops nothing else. */
export function valuesProblems(
  saved: Parameters<typeof valuesOf>[0],
  type: string,
  added: AddedProperties,
): Sentence[] {
  const values = valuesOf(saved);
  return [...wrongValues(values, type, added), ...strangeValues(values, added)];
}

/** What is wrong with what an asset says about its tags and other properties. Without its extension nobody knows its tags, and that comes first. */
export const saidProblems = (
  saved: Pick<SavedAsset, 'text' | 'events'>,
  { tags, unknown }: ExtensionHere,
  { properties: added, lost }: Pick<Setup, 'properties' | 'lost'>,
): Sentence[] => {
  const { project_tags } = saved.text;
  // A tag that isn't here can be in a file that nobody can read
  const isKnown = (id: string) => !isLostIn(lost, TAGS) || tags.tags.some((tag) => tag.id === id);
  return eachOnce([
    ...(unknown === undefined ? projectTagProblems(tags, { project_tags: project_tags.filter(isKnown) }) : [unknown]),
    ...valuesProblems(saved, 'asset', added),
  ]);
};
