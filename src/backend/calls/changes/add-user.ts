import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { newId } from '#backend/files/ids.ts';
import { addUser as addFile } from '#backend/files/team.ts';
import { namesake } from '#backend/rules/team.ts';
import { signed } from '#calls/call.ts';
import { newUser } from '#calls/records.ts';
import { refuseUnread } from './unread-team.ts';
import { NO_INSTRUCTIONS } from './user-text.ts';

type Takes = TakesOf<'add'>;

const OWN: ReadonlySet<string> = new Set(Object.keys({ ...newUser, ...signed }));

/** Puts somebody on the team. Gives their ID. */
export function addUser(now: Before, takes: Takes, all: Change): string {
  const { setup } = now;
  const { id = newId(), name, description = null, instructions, userType } = takes;
  if (Object.entries(takes).some(([field, value]) => value !== undefined && !OWN.has(field)))
    throw new Refused('Users only accept a name, description, user type, and instructions');
  if (userType === undefined) throw new Refused(`Specify whether ${name} is a person or an agent`, 'userType');
  if (instructions !== undefined && userType !== 'agent') throw new Refused(NO_INSTRUCTIONS);
  const other = namesake(setup.team, { id, name });
  if (other) throw new Refused(`${other.name} is already on the team in ${setup.name}. Choose a different name`);
  refuseUnread(now, name);
  addFile(all, id, { name, type: userType, about: description, ...(instructions !== undefined && { instructions }) });
  return id;
}
