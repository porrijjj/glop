/** What changes something on this computer before there is anything in a project. */
import { setTheme } from '#backend/files/settings.ts';
import { emoji } from '#backend/calls/at-hand.ts';
import type { Does } from '#backend/calls/does.ts';
import { keepDraft } from '#backend/calls/drafts.ts';
import { ofExtensions } from './extensions.ts';
import { ofLibraries } from './libraries.ts';
import { init, open } from './opening.ts';
import { you } from './you.ts';

export const ofComputer: Pick<Does<'change'>, 'open' | 'init' | 'you' | 'settings' | 'emoji' | 'keepDraft'> &
  typeof ofExtensions &
  typeof ofLibraries = {
  ...ofExtensions,
  ...ofLibraries,
  open,
  init,
  you,
  settings: ({ home }, { theme }) => Promise.try(() => ({ theme: setTheme(home, theme) })),
  emoji,
  keepDraft,
};
