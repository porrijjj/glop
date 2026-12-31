import { Refused } from '#backend/cache/refused.ts';
import { Unreadable } from '#backend/files/json.ts';
import { NotSaved } from '#backend/files/write.ts';
import { Invalid } from '#backend/rules/invalid.ts';
import { within } from '#backend/rules/sentence.ts';

export { Refused };

/** Everything was saved, and only what there is now could not be shown. */
export class Unseen extends Refused {}

/** Why Glopper didn't do something, in words for whoever asked. None when Glopper itself made a mistake. */
export const refusalIn = (error: unknown): string | undefined =>
  [Refused, NotSaved, Unreadable, Invalid].some((kind) => error instanceof kind) && error instanceof Error
    ? error.message
    : undefined;

/** The same for a command. */
export const typedIn = (error: unknown): string | undefined =>
  error instanceof Refused || error instanceof NotSaved ? error.typed : refusalIn(error);

/** Whether asking for the same again can't change that, such as when it needs a newer Glopper. */
export const isFinal = (error: unknown): boolean =>
  (error instanceof Refused || error instanceof NotSaved) && error.isFinal;

/** The same error for what is saved on this computer already, when only a project couldn't get it. `words` says that before why. */
export function butHere(error: unknown, words: (why: string) => string): unknown {
  const [page, typed] = [refusalIn(error), typedIn(error)];
  if (page === undefined || typed === undefined || error instanceof Unseen) return error;
  return new Refused(within({ page, typed }, words), undefined, { cause: error, isFinal: isFinal(error) });
}
