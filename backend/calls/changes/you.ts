import type { Now } from '#backend/cache/now.ts';
import { beOneOf } from '#backend/files/you.ts';
import type { Given } from '#calls/call.ts';
import type { you as definition } from '#calls/project.ts';
import { userIn } from './signed.ts';

/** It isn't saved in the project, so nothing there changes. */
export function you(now: Now, name: string, home: string): Given<(typeof definition)['gives']> {
  const { team } = now.setup;
  const user = userIn(now, name);
  beOneOf(
    home,
    team.map(({ id }) => id),
    user,
  );
  return { version: now.version, you: user };
}
