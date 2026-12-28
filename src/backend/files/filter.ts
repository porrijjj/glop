/** What a file says about which records something is about. */
import { z } from 'zod';
import { anyWord } from './pieces.ts';

/**
 * Only the records that match it, by the ID of each property, and in `not` none of those that match any of that. No property
 * can have that ID. `choices` is what each can ask for.
 */
export const filterOf = <Choices extends z.ZodType>(choices: Choices) =>
  z
    .object({ not: z.record(anyWord, choices).exactOptional() })
    .catchall(choices)
    .check(({ value, issues }) => {
      for (const id of Object.keys(value))
        for (const { message } of anyWord.safeParse(id).error?.issues ?? [])
          issues.push({ code: 'custom', input: value, path: [id], message });
    });
