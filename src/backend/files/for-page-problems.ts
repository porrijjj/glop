/** What is wrong with what an extension brings to the page. */
import { duplicates } from '#backend/rules/lists.ts';
import { addedProblems } from '#backend/rules/properties.ts';
import { DRAWN, type ForPage } from './for-page.ts';
import { unknownTypes } from './more-choices.ts';

/** What is wrong with the types of files and the properties, which records need, one sentence each. `subtypes` are the properties that its types have for their finer ones. */
export const pageProblems = (
  { fileTypes, linkTypes, properties, choices: more }: ForPage,
  subtypes: Parameters<typeof addedProblems>[0],
  typesOf: Parameters<typeof unknownTypes>[1],
): string[] => [
  ...duplicates(fileTypes, 'file type'),
  ...duplicates(linkTypes, 'link type'),
  ...duplicates(
    fileTypes.flatMap(({ endings }) => Object.keys(endings).map((id) => ({ id }))),
    'file ending',
  ),
  ...addedProblems([...subtypes, ...properties], more, 'extension'),
  ...unknownTypes({ properties, choices: more }, typesOf),
];

/** The same for what only shows records, and for guides. */
export const drawnProblems = (all: ForPage): string[] => [
  ...DRAWN.flatMap(([list, what]) => duplicates(all[list], what.toLowerCase())),
  ...all.recordTabs
    .filter(({ id }) => all.sections.some((one) => one.id === id))
    .map(({ id }) => `${id} is both a section and a tab. Show it as only one of them`),
  ...duplicates(all.guides, 'guide'),
];
