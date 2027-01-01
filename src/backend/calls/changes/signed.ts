/** Who makes a change, the way it is saved. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { userWith } from '#backend/cache/setup.ts';
import type { ByHandEvent } from '#backend/files/events.ts';
import { ID } from '#backend/files/ids.ts';
import type { You } from '#backend/files/you.ts';
import type { Before } from '#backend/calls/does.ts';
import { infoProperties } from '#backend/rules/event-info.ts';
import { asThem, isCalled, namesake, notOnTeam, unclear, type User, userNamed } from '#backend/rules/team.ts';
import { refuseGone } from './unread-team.ts';

type Info = NonNullable<ByHandEvent['who']>['info'];

export interface Signing {
  readonly by?: string | undefined;
  readonly info?: Info | undefined;
}

interface Signer {
  readonly who: { readonly user: string; readonly info?: NonNullable<Info> };
  readonly type: User['type'];
}

/** What can be known about it. */
const KNOWN = infoProperties.map(({ id }) => id);

/** Refuses your own name when it is also that of somebody else here. */
function refuseTwo({ setup: { name, team } }: Before, { id, name: own }: You, called: string): void {
  const other = namesake(team, { id, name: own });
  if (!other) return;
  const ids = [...(team.some((one) => one.id === id) ? [`${id} for yourself`] : []), `${other.id} for them`];
  const why = `${called} matches both you and another user in ${name}. Use ${ids.join(' or ')}, or choose a different name`;
  throw new Refused(
    other.type === 'agent' ? why : { page: why, typed: `${why}. If both are you, run ${asThem(other)}` },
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
  refuseGone(now, called);
  const names = now.setup.team.map(({ name }) => name);
  const others = names.length > 0 ? `Use an existing user (${names.join(', ')}), or add` : 'Add';
  throw new Refused(
    `No user on the team is named ${called}. ${others} one only for a new role with glopper add user NAME --user-type agent --guides GUIDE`,
  );
}

/** A user, or the name of anyone who isn't on the team. */
export function someone(now: Before, called: string): { user: string } | { name: string } {
  const user = userCalled(now, called);
  if (!user) refuseGone(now, called);
  if (!user && ID.test(called)) throw new Refused(`No user on the team has ID ${called}`);
  return user ? { user: user.id } : { name: called };
}

/** For whoever changes something and doesn't say who they are. */
export const NO_USER = 'Specify a user with --by NAME. New here? Run glopper onboard';

/** Whoever makes a change, who has to be on the team. Older files can also name anybody else, or nobody. */
export function signerOf(now: Before, { by, info }: Signing): Signer {
  if (by === undefined) throw new Refused(NO_USER);
  const other = Object.keys(info ?? {}).find((id) => !KNOWN.includes(id));
  if (other !== undefined) throw new Refused(`Unknown info field ${other}. Use ${KNOWN.join(', ')}`);
  const user = userCalled(now, by);
  if (user) return { who: { user: user.id, ...(info && { info }) }, type: user.type };
  refuseGone(now, by);
  throw new Refused(notOnTeam(by));
}

/** The same, the way it is saved. */
export const signedBy = (now: Before, takes: Signing): Signer['who'] => signerOf(now, takes).who;
