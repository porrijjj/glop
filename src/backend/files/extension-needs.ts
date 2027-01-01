/** What an extension says it needs, in the `needs` of its `extension.json`: Glopper, and other extensions. */
import { z } from 'zod';
import { duplicates } from '#backend/rules/lists.ts';
import { ownVersion, word } from './pieces.ts';

export const GLOPPER = 'glopper';

export interface Need {
  readonly id: string;
  readonly version: string;
}

export const needed = z.array(z.strictObject({ id: word, version: ownVersion })).check(({ value, issues }) => {
  const say = (message: string) => issues.push({ code: 'custom', input: undefined, path: [], message });
  if (value.every(({ id }) => id !== GLOPPER))
    say(`missing ${GLOPPER}; add the oldest version this extension works with`);
  for (const why of duplicates(value, 'extension')) say(why);
});
