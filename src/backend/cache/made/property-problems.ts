/** What is wrong with what an epic, a task or an asset says of the properties that its project and extensions add. */
import type { AddedProperties } from '#backend/cache/record-properties.ts';
import type { ExtensionHere, Setup } from '#backend/cache/setup.ts';
import type { SavedAsset } from '#backend/files/read.ts';
import { type Values, valuesOf } from '#backend/files/values.ts';
import { valueProblems } from '#backend/rules/properties.ts';
import { eachOnce, onPage, type Sentence } from '#backend/rules/sentence.ts';
import { extensionOf } from '#backend/rules/whole-ids.ts';
import { namesIn, type Whose } from './property-facts.ts';

const wrongValues = (values: Values, whose: Whose, { withOwn, whyWithout }: AddedProperties): string[] =>
  valueProblems(values, { ...whose, properties: withOwn, isHere: (extension) => whyWithout(extension) === undefined });

/** Values of extensions that the project doesn't need stay as they are, and this is all that says so. */
const strangeValues = (values: Values, added: AddedProperties): Sentence[] =>
  [...new Set(namesIn(values, added).map(extensionOf))].flatMap((extension) =>
    extension !== '' && added.isStrange(extension) ? (added.whyWithout(extension) ?? []) : [],
  );

/** What somebody has to correct. Until then such a value stays saved, isn't shown, and stops nothing else. */
export function valuesProblems(
  saved: Parameters<typeof valuesOf>[0],
  whose: Whose,
  added: AddedProperties,
): Sentence[] {
  const values = valuesOf(saved);
  return [...wrongValues(values, whose, added), ...strangeValues(values, added)];
}

/** The same with what breaks a rule. That can be one of them, and a rule can know less of what somebody can do about it. */
export const alsoWrong = (known: readonly Sentence[], broken: readonly string[]): Sentence[] =>
  eachOnce([...known, ...broken.filter((why) => !known.some((one) => onPage(one).startsWith(`${why}. `)))]);

/** What is wrong with what an asset says of its properties. Without its extension nobody knows its rules, and that comes first. */
export const saidProblems = (
  saved: Pick<SavedAsset, 'text' | 'events'>,
  { unknown }: ExtensionHere,
  { properties }: Pick<Setup, 'properties'>,
): Sentence[] =>
  eachOnce([
    ...(unknown === undefined ? [] : [unknown]),
    ...valuesProblems(saved, { type: 'asset', subtype: saved.text.type }, properties),
  ]);
