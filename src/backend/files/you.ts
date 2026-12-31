/** The user of this computer, and who that was before. They are the same in every project on it, and never have an account or a password. */
import { z } from 'zod';
import { user } from './formats.ts';
import { saved } from './json.ts';
import type { Keeps } from './keeps.ts';
import { OwnText } from './own-text.ts';
import { id } from './pieces.ts';

const person = z.strictObject({ id, name: user.says.shape.name, color: user.says.shape.color.unwrap() });
export type You = Readonly<z.infer<typeof person>>;
/** `others` were it before, each as they were last. */
const format = person.extend({ others: z.array(person).exactOptional() });
/** Whoever deletes it is a new person on every team from then on. */
const KEEP = 'Fix it instead of deleting it, or you will be treated as a new user in every project';
const you = new OwnText('you', saved(1, format), KEEP);

/** The first is who it is now. */
function everybody(all: z.infer<typeof format> | undefined): readonly You[] {
  if (!all) return [];
  const { others = [], ...now } = all;
  return [now, ...others];
}

/** None until they have said it. */
export const youIn = async (keeps: Keeps): Promise<You | undefined> => (await knownIn(keeps))[0];

export interface TriedYou {
  readonly you?: You | undefined;
  readonly why?: string;
}

/** The same for whoever can do without it. `why` is set when nobody can read who that is. */
export async function triedYou(keeps: Keeps): Promise<TriedYou> {
  const { saved: all, ...rest } = await you.tried(keeps);
  return { you: everybody(all)[0], ...rest };
}

/** Everybody who was set up on this computer, so they can come back before they are in any project. */
export const knownIn = async (keeps: Keeps): Promise<readonly You[]> => everybody(await you.read(keeps));

/** Somebody with the name and color they have by now. */
export const asNow = async (keeps: Keeps, before: You): Promise<You> =>
  (await knownIn(keeps)).find((one) => one.id === before.id) ?? before;

/** Remembers what `work` makes of whoever it was before. */
export async function become(keeps: Keeps, work: (before: You | undefined) => You): Promise<You> {
  const { others: _, ...now } = await you.change(keeps, (before) => {
    const known = everybody(before);
    const next = work(known[0]);
    return { ...next, others: known.filter((one) => one.id !== next.id) };
  });
  return now;
}
