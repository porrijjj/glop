/** What Settings and every page ask about this computer. */
import { isBuiltIn, librariesIn } from '#backend/files/libraries.ts';
import { themeIn } from '#backend/files/settings.ts';
import { VERSION } from '#backend/files/version.ts';
import { youIn } from '#backend/files/you.ts';
import { atHand } from './at-hand.ts';
import type { Does } from './does.ts';
import { librariesFor, newLibrary, shownLibrary } from './libraries.ts';
import { faces, people, shownYou } from './people.ts';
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

const libraries: Asks['libraries'] = async (here, { retries = false }) => {
  const { why } = await librariesIn(here.keeps);
  const all = await librariesFor(here, retries);
  return {
    libraries: all.map(({ id, address, ...rest }) => {
      const its = { id, repo: address, isBuiltIn: isBuiltIn(address), extensions: [] };
      return Object.assign(its, rest);
    }),
    ...(why !== undefined && { why }),
  };
};

const library: Asks['library'] = async (here, { address }) => {
  const found = await newLibrary(here, address);
  return shownLibrary(found);
};

/** Those about this computer, whatever the project. */
export const ofComputer: Pick<
  Asks,
  'projects' | 'people' | 'faces' | 'installed' | 'updates' | 'libraries' | 'library'
> = {
  projects,
  people,
  faces,
  installed,
  updates,
  libraries,
  library,
};
