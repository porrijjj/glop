/** Who makes a change, the way it is saved. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { TaskEvent } from '#backend/files/events.ts';
import { ID } from '#backend/files/ids.ts';
import type { You } from '#backend/files/you.ts';
import type { Before } from '#backend/calls/does.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { isCalled, namesake, unclear, type User, userNamed } from '#backend/rules/team.ts';
import { refuseUnread } from './unread-team.ts';

type Who = NonNullable<TaskEvent['who']>;

interface Signed {
  readonly by?: string | undefined;
  readonly info?: Who['info'] | undefined;
}

/** What can be known about it. */
const KNOWN = definitions.calculated.filter(({ how }) => how === 'info').map(({ id }) => id);

/** Refuses your own name when it is also that of somebody else here. */
function refuseTwo({ setup: { name, team } }: Before, { id, name: own }: You, called: string): void {
  const other = namesake(team, { id, name: own });
  if (!other) return;
  const ids = [...(team.some((one) => one.id === id) ? [`${id} for yourself`] : []), `${other.id} for them`];
  throw new Refused(
    `${called} matches both you and another user in ${name}. Use ${ids.join(' or ')}, or choose another name`,
  );
}

/**
 * The user somebody means, or nobody. The name of whoever uses this computer always means them, whatever they are called
 * here, or a new name would make them somebody else. So does the one that is still shown here, unless it is that of another
 * user. A name that could be several is refused, and an exact ID never could.
 */
function userCalled(now: Before, called: string): User | undefined {
  const { setup, you, formerly } = now;
  const own = () => setup.team.find(({ id }) => id === you?.id);
  if (you && isCalled(you, called) && setup.team.every(({ id }) => id !== called)) {
    refuseTwo(now, you, called);
    return own();
  }
  const [why] = unclear(setup.team, called);
  if (why !== undefined) throw new Refused(why);
  const user = userNamed(setup.team, called);
  return !user && formerly !== undefined && isCalled({ name: formerly }, called) ? own() : user;
}

/** What somebody is called who is saved by their ID or their name, also when they left. */
export const nameOf = ({ setup }: Now, by: string): string => userWith(setup, by)?.name ?? by;

/** The ID of somebody on the team. */
export function userIn(now: Before, called: string): string {
  const user = userCalled(now, called);
  if (user) return user.id;
  refuseUnread(now, called);
  const names = now.setup.team.map(({ name }) => name);
  const others = names.length > 0 ? `Use an existing user (${names.join(', ')}), or add` : 'Add';
  throw new Refused(
    `No user on the team is named ${called}. ${others} one only for a new role with glopper add user NAME --user-type agent --description TEXT`,
  );
}

/** A user, or the name of anyone who isn't on the team. */
export function someone(now: Before, called: string): { user: string } | { name: string } {
  const user = userCalled(now, called);
  if (!user) refuseUnread(now, called);
  if (!user && ID.test(called)) throw new Refused(`No user on the team has ID ${called}`);
  return user ? { user: user.id } : { name: called };
}

/** For what can also be saved while nobody says who does it. */
export const signedIfKnown = (now: Before, takes: Signed): { who?: Who } =>
  takes.by === undefined && takes.info === undefined ? {} : { who: signedBy(now, takes) };

export function signedBy(now: Before, { by, info }: Signed): Who {
  if (by === undefined) throw new Refused('Specify who made this change', 'by');
  const other = Object.keys(info ?? {}).find((id) => !KNOWN.includes(id));
  if (other !== undefined) throw new Refused(`Unknown info field ${other}. Use ${KNOWN.join(', ')}`);
  return { ...someone(now, by), ...(info && { info }) };
}

/** Whether it is a person or an agent. The team knows that of everyone on it, so only anyone else has to say it. */
export function userTypeOf({ setup }: Now, who: Who, said: User['type'] | undefined): User['type'] {
  const user = 'user' in who ? setup.team.find(({ id }) => id === who.user) : undefined;
  if (user && said !== undefined && said !== user.type)
    throw new Refused(`${user.name} is already on the team as ${user.type}. Omit --user-type`);
  const type = user?.type ?? said;
  if (type === undefined)
    throw new Refused(`Specify whether ${'name' in who ? who.name : who.user} is a person or an agent`, 'userType');
  return type;
}
