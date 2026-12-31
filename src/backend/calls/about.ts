import type { Given, InProject, Taken } from '#calls/call.ts';
import { triedYou } from '#backend/files/you.ts';
import { meIn } from './agent.ts';
import type { Answers } from './does.ts';
import type { Here } from './here.ts';

/** Answers a question about a project, for whoever only shows that. */
export const about =
  <Of extends InProject>(answers: Answers<Of>) =>
  async (here: Here, takes: Taken<Of> & { readonly me?: string | undefined }): Promise<Given<Of['gives']>> => {
    const user = await triedYou(here.keeps);
    return here.show(takes.project, (now) => answers({ ...now, user, me: meIn(now, user, takes.me) }, takes));
  };
