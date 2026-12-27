/** What is wrong with the lists of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { PROPERTIES, STATUSES, tagGroupAt, TAGS } from '#backend/files/places.ts';
import type { Properties, Statuses } from '#backend/files/formats.ts';
import { typesOf } from '#backend/files/property.ts';
import { duplicates } from '#backend/rules/lists.ts';
import { addedProblems } from '#backend/rules/properties.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import { declaredProblems } from '#backend/rules/tags.ts';

export const inFile = (place: string, all: readonly string[]): string[] => all.map((why) => `${place}: ${why}`);

interface Noticed {
  /** About properties whose kind or name can't be used. */
  readonly ofProperties: readonly { readonly name: string; readonly why: Sentence }[];
  /** About tags of the project that an extension already has. */
  readonly ofTags: readonly string[];
}

/** Of the lists for records. Whether a kind is there doesn't count for what is wrong with a property itself. */
export const listProblems = (
  { statuses, properties, tags }: Statuses & Properties & { readonly tags: Parameters<typeof declaredProblems>[0] },
  { ofProperties, ofTags }: Noticed,
): Sentence[] => [
  ...inFile(STATUSES, duplicates(statuses, 'status')),
  ...inFile(
    PROPERTIES,
    addedProblems(properties.map(({ id, name, choices = [], ...one }) => ({ id, name, choices, types: typesOf(one) }))),
  ),
  ...ofProperties.map(({ name, why }) => within(why, (one) => `${PROPERTIES}: Property ${name}: ${one}`)),
  ...inFile(TAGS, [...declaredProblems(tags, tagGroupAt), ...ofTags]),
];
