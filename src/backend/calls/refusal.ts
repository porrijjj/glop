import { Refused } from '#backend/cache/refused.ts';
import { Unreadable } from '#backend/files/json.ts';
import { NotSaved } from '#backend/files/write.ts';
import { Invalid } from '#backend/rules/invalid.ts';

export { Refused };

/** Why glopper didn't do something, in words for whoever asked. None when glopper itself made a mistake. */
export const refusalIn = (error: unknown): string | undefined =>
  [Refused, NotSaved, Unreadable, Invalid].some((kind) => error instanceof kind) && error instanceof Error
    ? error.message
    : undefined;
