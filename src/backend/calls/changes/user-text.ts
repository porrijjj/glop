/** What a user says about themselves, and what an agent follows. Their name and color come from elsewhere. */
import { recordNamed } from '#backend/cache/named.ts';
import { Refused } from '#backend/cache/refused.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { describeUser } from '#backend/files/team.ts';
import { valuesWith } from './values-text.ts';

/** Why nobody else gets them. */
export const NO_INSTRUCTIONS = 'Only agent users have instructions';

/** Gives the ID of the user, or null when `called` is something else. */
export function setUser(now: Before, called: string, said: Omit<TakesOf<'set'>, 'name' | 'by' | 'info'>, all: Change) {
  const { db, items, setup } = now;
  const { id, name, type } = items.record(recordNamed(db, called));
  const user = userWith(setup, id);
  if (type !== 'user' || !user) return null;
  const { description, instructions, properties, ...rest } = said;
  const isAgent = user.type === 'agent';
  if (instructions !== undefined && !isAgent) throw new Refused(NO_INSTRUCTIONS);
  if (properties) valuesWith(now, { text: { properties: {} }, events: [] }, Object.entries(properties), { type }); // it has none, so this refuses each by its name
  if (
    [description, instructions].every((one) => one === undefined) ||
    Object.values(rest).some((one) => one !== undefined)
  )
    throw new Refused(
      `${name} is a user; only ${isAgent ? 'description and instructions' : 'the description'} can be changed`,
    );
  describeUser(all, id, { description, instructions });
  return id;
}
