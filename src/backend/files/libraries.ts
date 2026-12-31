/** The libraries that somebody trusts. What they list can be installed with a click, so only somebody here adds one, and nothing in a project does. */
import { z } from 'zod';
import { saved } from './json.ts';
import type { Keeps } from './keeps.ts';
import { OwnText } from './own-text.ts';
import { isSameRepo, repo } from './repo.ts';

/** The one that Glopper knows. It is always there, and this is all that Glopper knows of it. */
export const OURS = 'https://github.com/porrijjj/glopper-library';

const format = saved(1, z.strictObject({ libraries: z.array(z.strictObject({ address: repo })) }));
const list = new OwnText('libraries', format);

/** Their addresses. `why` is set when nobody can read which ones were added. */
export async function librariesIn(keeps: Keeps): Promise<{ readonly all: readonly string[]; readonly why?: string }> {
  const { saved: { libraries = [] } = {}, ...rest } = await list.tried(keeps);
  return { all: [OURS, ...libraries.map(({ address }) => address)], ...rest };
}

/** Whether it came with Glopper, so nobody takes it off. */
export const isBuiltIn = (address: string): boolean => isSameRepo(address, OURS);

/** Gives whether that is new. */
export async function trust(keeps: Keeps, address: string): Promise<boolean> {
  if ((await librariesIn(keeps)).all.some((one) => isSameRepo(one, address))) return false;
  await list.change(keeps, (all) => ({ libraries: [...(all?.libraries ?? []), { address }] }));
  return true;
}

/** Gives whether it was there. */
export async function distrust(keeps: Keeps, address: string): Promise<boolean> {
  const isIt = (one: { readonly address: string }) => isSameRepo(one.address, address);
  const before = await list.read(keeps);
  if (before?.libraries.some(isIt) !== true) return false;
  await list.change(keeps, (all) => ({ libraries: (all?.libraries ?? []).filter((one) => !isIt(one)) }));
  return true;
}
