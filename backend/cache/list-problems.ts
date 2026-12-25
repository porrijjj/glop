/** What is wrong with the lists of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { PROPERTIES, STATUSES, TAGS } from '#backend/files/places.ts';
import type { Properties, Statuses } from '#backend/files/formats.ts';
import { duplicates } from '#backend/rules/lists.ts';
import { addedProblems } from '#backend/rules/properties.ts';

export const inFile = (place: string, all: readonly string[]): string[] => all.map((why) => `${place}: ${why}`);

interface Noticed {
  /** About properties whose kind or name can't be used. */
  readonly ofProperties: readonly string[];
  /** About tags of the project that an extension already has. */
  readonly ofTags: readonly string[];
}

/** Of the lists for records. Whether a kind is there doesn't count for what is wrong with a property itself. */
export const listProblems = (
  { statuses, properties }: Statuses & Properties,
  { ofProperties, ofTags }: Noticed,
): string[] => [
  ...inFile(STATUSES, duplicates(statuses, 'status')),
  ...inFile(PROPERTIES, [...addedProblems(properties), ...ofProperties]),
  ...inFile(TAGS, ofTags),
];
