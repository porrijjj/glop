/** What changes something on this computer before there is anything in a project. */
import { setTheme } from '#backend/files/settings.ts';
import { emoji } from '#backend/calls/at-hand.ts';
import type { Does } from '#backend/calls/does.ts';
import { keepDraft } from '#backend/calls/drafts.ts';
import { askAgain } from '#backend/calls/programs.ts';
import { ofExtensions } from './extensions.ts';
import { ofLibraries } from './libraries.ts';
import { init, open } from './opening.ts';
import { you } from './you.ts';

export const ofComputer: Pick<
  Does<'change'>,
  'open' | 'forget' | 'init' | 'you' | 'settings' | 'askAgain' | 'emoji' | 'keepDraft'
> &
  typeof ofExtensions &
  typeof ofLibraries = {
  ...ofExtensions,
  ...ofLibraries,
  open,
  forget: async (here, { project }) => {
    await here.forget(project);
    return {};
  },
  init,
  you,
  settings: async ({ keeps }, { theme }) => ({ theme: await setTheme(keeps, theme) }),
  askAgain,
  emoji,
  keepDraft,
};
