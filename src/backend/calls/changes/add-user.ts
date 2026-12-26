import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { newId } from '#backend/files/ids.ts';
import { addUser as addFile } from '#backend/files/team.ts';
import { namesake } from '#backend/rules/team.ts';
import { inProject, signed } from '#calls/call.ts';
import { newUser } from '#calls/records.ts';
import { refuseUnread } from './unread-team.ts';

type Takes = TakesOf<'add'>;

const OWN: ReadonlySet<string> = new Set(Object.keys({ ...inProject, ...newUser, ...signed }));

/** Puts somebody on the team. Gives their ID. */
export function addUser(now: Before, takes: Takes, all: Change): string {
  const { setup } = now;
  const { id = newId(), name, description = null, userType } = takes;
  if (Object.entries(takes).some(([field, value]) => value !== undefined && !OWN.has(field)))
    throw new Refused('Users only accept a name, description, and user type');
  if (userType === undefined) throw new Refused(`Specify whether ${name} is a person or an agent`, 'userType');
  const other = namesake(setup.team, { id, name });
  if (other) throw new Refused(`${other.name} is already on the team in ${setup.name}. Choose a different name`);
  refuseUnread(now, name);
  addFile(all, id, { name, type: userType, about: description });
  return id;
}
