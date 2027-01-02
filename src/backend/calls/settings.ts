/** What Settings and every page ask about this computer. */
import { themeIn } from '#backend/files/settings.ts';
import { VERSION } from '#backend/files/version.ts';
import { youIn } from '#backend/files/you.ts';
import { atHand } from './at-hand.ts';
import type { Does } from './does.ts';
import { libraries, library } from './asked-libraries.ts';
import { faces, people, shownYou } from './people.ts';
import { programs } from './programs.ts';
import { installed } from './shown/extensions.ts';
import { updatesFor } from './updates.ts';

type Asks = Does<'ask'>;

const projects: Asks['projects'] = async (here) => {
  const { keeps } = here;
  const [theme, you, emoji] = await Promise.all([themeIn(keeps), youIn(keeps), atHand(keeps)]);
  const why = here.whyLost();
  return {
    you: shownYou(you),
    projects: await here.all(),
    theme,
    emoji,
    version: VERSION,
    notices: why === undefined ? [] : [why],
  };
};

const updates: Asks['updates'] = async (here, options) => {
  const { updates: all, why } = await updatesFor(here, here.installed.extensions, options);
  return { updates: all, ...(why.length > 0 && { why: [...new Set(why)].join(' ') }) };
};

/** Those about this computer, whatever the project. */
export const ofComputer: Pick<
  Asks,
  'projects' | 'programs' | 'people' | 'faces' | 'installed' | 'updates' | 'libraries' | 'library'
> = {
  projects,
  programs,
  people,
  faces,
  installed,
  updates,
  libraries,
  library,
};
