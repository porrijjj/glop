import type { Given, InProject, Taken } from '#calls/call.ts';
import { meIn } from './agent.ts';
import type { Answers } from './does.ts';
import type { Here } from './here.ts';

/** Answers a question about a project, for whoever asks it. */
export const about =
  <Of extends InProject>(answers: Answers<Of>) =>
  (here: Here, takes: Taken<Of> & { readonly me?: string | undefined }): Promise<Given<Of['gives']>> =>
    here.ask(takes.project, (now) => {
      const me = meIn(now, here.home, takes.me);
      return answers({ ...now, me }, takes);
    });
