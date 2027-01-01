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
import { ofProject } from './wrong-properties.ts';

export const inFile = (place: string, all: readonly string[]): string[] => all.map((why) => `${place}: ${why}`);

interface Noticed {
  /** The types of an extension that the project uses. */
  readonly typesOf: Parameters<typeof unknownTypes>[1];
  /** About properties whose kind can't be used. */
  readonly ofProperties: readonly { readonly name: string; readonly why: Sentence }[];
  /** What the project has from all of them. */
  readonly lists: Parameters<typeof ofProject>[0];
  readonly installed: Parameters<typeof ofProject>[1];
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
  { typesOf, ofProperties, lists, installed }: Noticed,
): Sentence[] => [
  ...inFile(STATUSES, duplicates(statuses, 'status')),
  ...inFile(PROPERTIES, addedProblems(properties, choices, 'project')),
  ...inFile(PROPERTIES, unknownTypes({ properties, choices }, typesOf)),
  ...inFile(GUIDES, guideProblems(guides)),
  ...guideNotice(users),
  ...[...ofProperties, ...ofProject(lists, installed, properties)].map(({ name, why }) =>
    within(why, (one) => `${PROPERTIES}: Property ${name}: ${one}`),
  ),
];
