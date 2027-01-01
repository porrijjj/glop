/** What is wrong with the lists of a project. People write them by hand, so each mistake is said in one sentence, with its file. */
import { guideProblems } from '#backend/files/guide.ts';
import { GUIDES, PROPERTIES, STATUSES } from '#backend/files/places.ts';
import type { Guides, Properties, Statuses } from '#backend/files/formats.ts';
import { unknownTypes } from '#backend/files/more-choices.ts';
import { guideNotice } from '#backend/rules/guided.ts';
import { duplicates } from '#backend/rules/lists.ts';
import { addedProblems } from '#backend/rules/properties.ts';
import { type Sentence, within } from '#backend/rules/sentence.ts';
import type { User } from '#backend/rules/team.ts';

export const inFile = (place: string, all: readonly string[]): string[] => all.map((why) => `${place}: ${why}`);

interface Noticed {
  /** The types of an extension that the project uses. */
  readonly typesOf: Parameters<typeof unknownTypes>[1];
  /** About properties whose kind or name can't be used. */
  readonly ofProperties: readonly { readonly name: string; readonly why: Sentence }[];
}

/** Of the lists for records, and of the team. Whether a kind is there doesn't count for what is wrong with a property itself. */
export const listProblems = (
  {
    statuses,
    properties,
    choices = [],
    guides,
    users,
  }: Statuses & Properties & Guides & { readonly users: readonly User[] },
  { typesOf, ofProperties }: Noticed,
): Sentence[] => [
  ...inFile(STATUSES, duplicates(statuses, 'status')),
  ...inFile(PROPERTIES, addedProblems(properties, choices)),
  ...inFile(PROPERTIES, unknownTypes({ properties, choices }, typesOf)),
  ...inFile(GUIDES, guideProblems(guides)),
  ...guideNotice(users),
  ...ofProperties.map(({ name, why }) => within(why, (one) => `${PROPERTIES}: Property ${name}: ${one}`)),
];
