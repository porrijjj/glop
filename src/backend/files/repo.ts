/** The address of a public repo on GitHub, always written the same. */
import { z } from 'zod';

const FORM = /^https:\/\/github\.com\/[\w-]+\/(?!\.{1,2}$)[\w.-]+(?<!\.git)$/u;
export const repo = z.string().regex(FORM, 'use the address of a repo such as https://github.com/OWNER/NAME');

/** What an installed extension says it is from when that is a repo. Only that has its version behind `/tree/`. */
export function repoIn(from: string | undefined): string | undefined {
  const [, address] = /^(.+)\/tree\/[0-9a-f]{40}$/u.exec(from ?? '') ?? [];
  return address !== undefined && FORM.test(address) ? address : undefined;
}

/** Two of them are the same repo in any case. */
export const isSameRepo = (one: string, other: string): boolean => one.toLowerCase() === other.toLowerCase();

/** What stands for a repo where nobody may give an address, as OWNER/NAME. */
export const nameOf = (address: string): string => address.replace('https://github.com/', '');
