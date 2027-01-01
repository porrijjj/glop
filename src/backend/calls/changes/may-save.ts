/** For what takes long before it saves anything, so that it doesn't run for nothing. */
import type { Now } from '#backend/cache/now.ts';
import { Refused } from '#backend/cache/refused.ts';
import { meIn } from '#backend/calls/agent.ts';
import type { Here } from '#backend/calls/here.ts';
import { triedYou } from '#backend/files/you.ts';
import { NO_USER } from './signed.ts';

/** Gives what refuses them once it knows the project, when they could save nothing there. */
export async function maySave({ keeps }: Here, by: string | undefined): Promise<(now: Now) => void> {
  const user = await triedYou(keeps);
  return (now) => {
    const why = by === undefined ? NO_USER : meIn(now, user, by).why;
    if (why !== undefined) throw new Refused(why);
  };
}
