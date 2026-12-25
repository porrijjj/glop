/** Who makes a change, the way it is saved. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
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
export function userCalled({ setup }: Now, called: string): User | undefined {
  const [why] = unclear(setup.team, called);
  if (why !== undefined) throw new Refused(why);
  return userNamed(setup.team, called);
}

export function signedBy(now: Now, { by, info }: Signed): Who {
  if (by === undefined) throw new Refused('Say who does this, with by');
  const other = Object.keys(info ?? {}).find((id) => !KNOWN.includes(id));
  if (other !== undefined) throw new Refused(`Nothing has the info ${other}. Use ${KNOWN.join(', ')}`);
  const user = userCalled(now, by);
  if (!user && ID.test(by)) throw new Refused(`Nobody on the team has the ID ${by}`);
  return { ...(user ? { user: user.id } : { name: by }), ...(info && { info }) };
}
