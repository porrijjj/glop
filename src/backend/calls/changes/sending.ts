import type { Changes } from '#backend/calls/does.ts';
import type { InProject, Taken } from '#calls/call.ts';
import { changing } from './changing.ts';
import type { Said } from './say.ts';

/** Makes a change that says something, which gets the files that somebody added to it. */
export const sending = <Of extends InProject>(says: Changes<Of>) =>
  changing<Of>(says, async ({ keeps }, { added }: Omit<Taken<Of>, 'project'> & Pick<Said, 'added'>) =>
    added ? { added: await keeps.unsent(added) } : {},
  );
