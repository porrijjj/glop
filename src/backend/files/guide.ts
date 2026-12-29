/** What an extension says of each guide it brings, in the `guides` of its `extension.json`. */
import { z } from 'zod';
import { wholeId } from '#backend/rules/whole-ids.ts';
import type { Entry } from './entries.ts';
import { path, text, word } from './pieces.ts';

export const guide = z.strictObject({
  id: word,
  name: text,
  /** When to read it, for an agent that looks for something to help. */
  about: text.max(1000, 'use at most 1000 characters'),
  /** Where its text is. It can lead to other files beside it. */
  file: path.regex(/\.md$/iu, 'use a Markdown file (.md)'),
});

/** One that somebody can read, by its whole ID such as `flags/making`. */
export type Guide = z.output<typeof guide> & Entry;
/** Those that an extension brings. */
export const guidesOf = (brings: {
  readonly id: string;
  readonly guides: readonly z.output<typeof guide>[];
}): Guide[] =>
  brings.guides.map((one) => Object.assign({}, one, { id: wholeId(brings.id, one.id), extension: brings.id }));
