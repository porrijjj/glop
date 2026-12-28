/** Users who were taken off the team. What they did still names them, but nothing new does. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { unclear, type User, userNamed } from '#backend/rules/team.ts';

/** The archived user somebody means, if there is one. */
export function archivedCalled({ setup: { users } }: Pick<Now, 'setup'>, called: string): User | undefined {
  const all = users.filter(({ archived }) => archived);
  const [why] = unclear(all, called);
  if (why !== undefined) throw new Refused(why);
  return userNamed(all, called);
}

/** Nobody can be assigned, asked or sign with the name of one, or it would look like somebody else's. */
export function refuseArchived(now: Pick<Now, 'setup'>, called: string): void {
  const user = archivedCalled(now, called);
  if (user) throw new Refused(`${user.name} is archived. Run glopper restore-user ${user.id} first`);
}
