/** Who makes a change, the way it is saved. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { TaskEvent } from '#backend/files/events.ts';
import { ID } from '#backend/files/ids.ts';
import { definitions } from '#backend/rules/definitions.ts';
import { unclear, type User, userNamed } from '#backend/rules/team.ts';

type Who = NonNullable<TaskEvent['who']>;

interface Signed {
  readonly by?: string | undefined;
  readonly info?: Who['info'] | undefined;
}

/** What can be known about it. */
const KNOWN = definitions.calculated.filter(({ how }) => how === 'info').map(({ id }) => id);

/** The user somebody means, or nobody. A name that could be several is refused. */
function userCalled({ setup }: Now, called: string): User | undefined {
  const [why] = unclear(setup.team, called);
  if (why !== undefined) throw new Refused(why);
  return userNamed(setup.team, called);
}

/** What somebody is called who is saved by their ID or their name, also when they left. */
export const nameOf = ({ setup }: Now, by: string): string => userWith(setup, by)?.name ?? by;

/** The ID of somebody on the team. */
export function userIn(now: Now, called: string): string {
  const user = userCalled(now, called);
  if (user) return user.id;
  const names = now.setup.team.map(({ name }) => name);
  throw new Refused(`Nobody on the team is called ${called}. Use ${names.join(', ')}`);
}

/** A user, or the name of anyone who isn't on the team. */
export function someone(now: Now, called: string): { user: string } | { name: string } {
  const user = userCalled(now, called);
  if (!user && ID.test(called)) throw new Refused(`Nobody on the team has the ID ${called}`);
  return user ? { user: user.id } : { name: called };
}

/** For what can also be saved while nobody says who does it. */
export const signedIfKnown = (now: Now, takes: Signed): { who?: Who } =>
  takes.by === undefined && takes.info === undefined ? {} : { who: signedBy(now, takes) };

export function signedBy(now: Now, { by, info }: Signed): Who {
  if (by === undefined) throw new Refused('Say who does this, with by');
  const other = Object.keys(info ?? {}).find((id) => !KNOWN.includes(id));
  if (other !== undefined) throw new Refused(`Nothing has the info ${other}. Use ${KNOWN.join(', ')}`);
  return { ...someone(now, by), ...(info && { info }) };
}

/** Whether it is a person or an agent. The team knows that of everyone on it, so only anyone else has to say it. */
export function userTypeOf({ setup }: Now, who: Who, said: User['type'] | undefined): User['type'] {
  const user = 'user' in who ? setup.team.find(({ id }) => id === who.user) : undefined;
  if (user && said !== undefined && said !== user.type)
    throw new Refused(`${user.name} is on the team as ${user.type}, so leave out what they are`);
  const type = user?.type ?? said;
  if (type === undefined)
    throw new Refused(`Say whether ${'name' in who ? who.name : who.user} is a person or an agent`);
  return type;
}
