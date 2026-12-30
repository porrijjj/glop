/** What an extension says of each guide it brings, in the `guides` of its `extension.json`, and a project in its `guides.json`. */
import { z } from 'zod';
import { duplicates } from '#backend/rules/lists.ts';
import { ofProject, PROJECT, wholeId } from '#backend/rules/whole-ids.ts';
import type { Entry } from './entries.ts';
import { placeOfExtension } from './folders.ts';
import { path, text, word } from './pieces.ts';
import { HOME } from './places.ts';

/** Those about a job that every type of work with stages has. */
const JOBS = ['making', 'reviewing'] as const;
/** Those that Glopper brings, which people read by these names. */
export const GLOPPERS: ReadonlySet<string> = new Set(['start', ...JOBS, 'extending']);

export const guide = z.strictObject({
  id: word,
  name: text,
  /** When to read it, for an agent that looks for something to help. */
  about: text.max(1000, 'use at most 1000 characters'),
  /** Where its text is. It can lead to other files beside it. */
  file: path.regex(/\.md$/iu, 'use a Markdown file (.md)'),
  /** The guides of Glopper that it goes on from. Whoever reads it gets those first. */
  with: z
    .array(z.enum(JOBS, `use ${JOBS.join(' or ')}`))
    .min(1, 'cannot be empty')
    .exactOptional(),
});

type Said = z.output<typeof guide>;

/** One that somebody can read, by its whole ID such as `flags/making`. */
export type Guide = Said &
  Entry & {
    /** The place of the folder that its file is in. */
    readonly folder: string;
  };
export interface Brings {
  readonly id: string;
  readonly guides: readonly Said[];
}
/** What stands in its guides for the extension. */
export const PROJECT_GUIDES = ofProject('guides');
/** Those that an extension brings, or a project. Of two with one ID it is the first, until somebody corrects that. */
export const guidesOf = ({ id, guides }: Brings): Guide[] => {
  const folder = id === PROJECT_GUIDES ? HOME : placeOfExtension(id);
  const only = guides.filter(({ id: own }, at) => guides.findIndex((one) => one.id === own) === at);
  return only.map((one) => Object.assign({}, one, { id: wholeId(id, one.id), extension: id, folder }));
};

/** The ID of the extension that one comes from, or that of the project. */
export const broughtBy = ({ extension }: Pick<Guide, 'extension'>): string =>
  extension === PROJECT_GUIDES ? PROJECT : extension;

/** What is wrong with the IDs of those that a project brings, one sentence each. */
export const guideProblems = (guides: readonly Said[]): string[] => [
  ...duplicates(guides, 'guide'),
  ...guides
    .filter(({ id }) => GLOPPERS.has(id))
    .map(({ id }) => `Guide ID ${id} is reserved for a built-in guide. Choose another ID`),
];
