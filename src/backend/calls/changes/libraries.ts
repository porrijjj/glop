/** What the page changes about the libraries that somebody trusts. */
import type { Does } from '#backend/calls/does.ts';
import { addSeen, removeKnown, shownLibrary } from '#backend/calls/libraries.ts';

export const ofLibraries: Pick<Does<'change'>, 'addLibrary' | 'removeLibrary'> = {
  addLibrary: (here, { address, seen }) =>
    here.outside.inLine(async () => {
      const { isAdded, ...found } = await addSeen(here, address, seen);
      return { ...shownLibrary(found), isAdded };
    }),
  removeLibrary: (here, { library }) =>
    Promise.try(() => {
      removeKnown(here.home, library);
      return {};
    }),
};
