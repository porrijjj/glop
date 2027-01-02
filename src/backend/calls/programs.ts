/** The programs that the app starts without asking first. */
import { askAgainIn, unaskedIn } from '#backend/files/chosen-programs.ts';
import type { Does } from './does.ts';
import { realFolder } from './open-files.ts';

export const programs: Does<'ask'>['programs'] = async (here, { project }) => ({
  programs: await unaskedIn(here.home, realFolder(here, project)),
});

export const askAgain: Does<'change'>['askAgain'] = async (here, { project, program }) => ({
  programs: await askAgainIn(here.home, realFolder(here, project), program),
});
