/** What Settings asks about libraries. */
import { isBuiltIn, librariesIn } from '#backend/files/libraries.ts';
import type { Does } from './does.ts';
import { librariesFor, newLibrary, shownLibrary } from './libraries.ts';

type Asks = Does<'ask'>;

export const libraries: Asks['libraries'] = async (here, { retries = false }) => {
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

export const library: Asks['library'] = async (here, { address }) => {
  const found = await newLibrary(here, address);
  return shownLibrary(found);
};
