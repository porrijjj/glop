import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { beOneOf } from '#backend/files/you.ts';
import type { Given } from '#calls/call.ts';
import type { you as definition } from '#calls/project.ts';
import { userCalled } from './signed.ts';

/** It isn't saved in the project, so nothing there changes. */
export function you(now: Now, name: string, home: string): Given<(typeof definition)['gives']> {
  const { team } = now.setup;
  const user = userCalled(now, name);
  if (!user) throw new Refused(`Nobody on the team is called ${name}. Use ${team.map((one) => one.name).join(', ')}`);
  beOneOf(
    home,
    team.map(({ id }) => id),
    user.id,
  );
  return { version: now.version, you: user.id };
}
