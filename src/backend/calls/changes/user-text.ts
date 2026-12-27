/** What a user says about themselves, and an agent follows. Their name and color come from elsewhere. */
import { recordNamed } from '#backend/cache/named.ts';
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import type { TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { describeUser } from '#backend/files/team.ts';

/** Gives the ID of the user, or null when `called` is something else. */
export function setUser({ db, items }: Now, called: string, said: Omit<TakesOf<'set'>, 'name'>, all: Change) {
  const { id, name, type } = items.record(recordNamed(db, called));
  if (type !== 'user') return null;
  const { description, ...rest } = said;
  if (description === undefined || Object.values(rest).some((one) => one !== undefined))
    throw new Refused(`${name} is a user; only the description can be changed`);
  describeUser(all, id, description);
  return id;
}
