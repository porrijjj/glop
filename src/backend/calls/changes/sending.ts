import type { Changes } from '#backend/calls/does.ts';
import type { Here } from '#backend/calls/here.ts';
import { forgetSent, sentAs } from '#backend/files/drafts.ts';
import type { Given, InProject, Taken } from '#calls/call.ts';
import { changing } from './changing.ts';
import type { Said } from './say.ts';

/** Makes a change that says something, which gets the files that somebody added to it. Once it is saved, nobody needs them there. */
export const sending =
  <Of extends InProject>(says: Changes<Of>) =>
  async (here: Here, takes: Taken<Of> & Pick<Said, 'text' | 'draft' | 'added'>): Promise<Given<Of['gives']>> => {
    const { text = '', draft, added: ids } = takes;
    if (!ids) return changing(says)(here, takes);
    const added = await here.keeps.unsent(ids);
    const given = await changing<Of>((now, its, all) => says({ ...now, added }, its, all))(here, takes);
    if (draft !== undefined)
      await forgetSent(here.keeps, sentAs({ id: draft, text, files: ids.map((id) => ({ id })) }), ids);
    return given;
  };
