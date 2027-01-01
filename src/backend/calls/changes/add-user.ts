import { Refused } from '#backend/cache/refused.ts';
import type { Before, TakesOf } from '#backend/calls/does.ts';
import type { Change } from '#backend/files/change.ts';
import { addUser as addFile } from '#backend/files/team.ts';
import { namesake } from '#backend/rules/team.ts';
import { signed } from '#calls/call.ts';
import { newUser } from '#calls/records.ts';
import { refuseGone } from './unread-team.ts';
import { NO_INSTRUCTIONS, valuesOfNew } from './user-text.ts';

type Takes = TakesOf<'add'>;

const OWN: ReadonlySet<string> = new Set(['properties', ...Object.keys({ ...newUser, ...signed })]);

/** Puts somebody on the team. Gives their ID. */
export function addUser(now: Before, takes: Takes, all: Change): string {
  const { setup } = now;
  const { id = all.newId(), name, description = null, instructions, userType, properties: said = {} } = takes;
  if (Object.entries(takes).some(([field, value]) => value !== undefined && !OWN.has(field)))
    throw new Refused('Users only accept a name, description, user type, instructions, and properties');
  if (userType === undefined)
    throw new Refused({
      page: `Specify whether ${name} is a person or an agent`,
      typed: `Specify --user-type agent or --user-type person for ${name}`,
    });
  if (instructions !== undefined && userType !== 'agent') throw new Refused(NO_INSTRUCTIONS);
  const other = namesake(setup.team, { id, name });
  if (other) throw new Refused(`${other.name} is already on the team in ${setup.name}. Choose a different name`);
  refuseGone(now, name);
  const properties = valuesOfNew(now, { id, name, userType }, said);
  addFile(all, id, {
    name,
    type: userType,
    about: description,
    ...(instructions !== undefined && { instructions }),
    properties,
  });
  return id;
}
