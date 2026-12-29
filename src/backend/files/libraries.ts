/** The libraries that somebody trusts on this computer. What they list can be installed with a click, so only somebody here adds one, and nothing in a project does. */
import { z } from 'zod';
import { ListAtHome } from './list-at-home.ts';
import { isSameRepo, repo } from './repo.ts';

/** The one that Glopper knows. It is always there, and this is all that Glopper knows of it. */
export const OURS = 'https://github.com/porrijjj/glopper-library';

const list = new ListAtHome('libraries.json', 'libraries', 1, z.strictObject({ address: repo }));

/** Their addresses. `why` is set when nobody can read which ones were added. */
export function librariesOn(home: string): { readonly all: readonly string[]; readonly why?: string } {
  const { saved, ...rest } = list.tried(home);
  return { all: [OURS, ...saved.map(({ address }) => address)], ...rest };
}

/** Whether it came with Glopper, so nobody takes it off. */
export const isBuiltIn = (address: string): boolean => isSameRepo(address, OURS);

/** Gives whether that is new. */
export async function trust(home: string, address: string): Promise<boolean> {
  if (librariesOn(home).all.some((one) => isSameRepo(one, address))) return false;
  await list.change(home, (all) => [...all, { address }]);
  return true;
}

/** Gives whether it was there. */
export async function distrust(home: string, address: string): Promise<boolean> {
  const isIt = (one: { readonly address: string }) => isSameRepo(one.address, address);
  if (!list.read(home).some(isIt)) return false;
  await list.change(home, (all) => all.filter((one) => !isIt(one)));
  return true;
}
