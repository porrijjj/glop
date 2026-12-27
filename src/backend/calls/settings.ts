/** What Settings and every page ask about this computer. */
import { librariesOn } from '#backend/files/libraries.ts';
import { themeOn } from '#backend/files/settings.ts';
import { VERSION } from '#backend/files/version.ts';
import { youOn } from '#backend/files/you.ts';
import type { Does } from './does.ts';
import type { Here } from './here.ts';
import { librariesFor } from './libraries.ts';
import { faces, people, shownYou } from './people.ts';
import { installed } from './shown/extensions.ts';
import { updatesFor } from './updates.ts';

type Asks = Does<'ask'>;

const projects: Asks['projects'] = (here) =>
  Promise.resolve(here.whyLost()).then((why) => ({
    you: shownYou(youOn(here.home)),
    projects: here.all(),
    theme: themeOn(here.home),
    version: VERSION,
    notices: why === undefined ? [] : [why],
  }));

const updates = async (here: Here) => ({ updates: (await updatesFor(here, here.installed.extensions)).updates });

const libraries: Asks['libraries'] = async (here) => {
  const { why } = librariesOn(here.home);
  const all = await librariesFor(here);
  return {
    libraries: all.map(({ id, address, ...rest }) => Object.assign({ id, repo: address, extensions: [] }, rest)),
    ...(why !== undefined && { why }),
  };
};

/** Those about this computer, whatever the project. */
export const ofComputer: Pick<Asks, 'projects' | 'people' | 'faces' | 'installed' | 'updates' | 'libraries'> = {
  projects,
  people,
  faces,
  installed,
  updates,
  libraries,
};
