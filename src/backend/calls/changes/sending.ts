import type { Changes } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import type { Given, InProject, Taken } from '#calls/call.ts';
import { changing } from './changing.ts';
import type { Said } from './say.ts';

/** Makes a change that says something, which gets the files that somebody added to it. */
export const sending =
  <Of extends InProject>(says: Changes<Of>) =>
  async (here: Here, takes: Taken<Of> & Pick<Said, 'added'>): Promise<Given<Of['gives']>> => {
    const added = takes.added && (await here.keeps.unsent(takes.added));
    return changing<Of>((now, its, all) => says({ ...now, ...(added && { added }) }, its, all))(here, takes);
  };
