/** What the command says about itself: its help and its version. */
import { VERSION } from '#backend/calls/at-home.ts';
import { callNamed, commands } from '#ways/named.ts';
import { helpFor, helpForAll } from './help.ts';
import { ownCalls, ownNamed } from './own.ts';

export const HELP = new Set(['help', '--help', '-h']);

export function helpOn(name: string | undefined): string {
  if (name === undefined) return helpForAll({ ...commands, ...ownCalls });
  const own = ownNamed(name);
  return own ? helpFor(name, own.call) : helpFor(...callNamed(name));
}

/** Which Glopper this is. The version stays the same for a while, and the commit doesn't. */
export const versionOf = (commit?: string): string => (commit === undefined ? VERSION : `${VERSION} (${commit})`);

/** None when somebody typed a command that does something. */
export function itself(typed: string, name: string | undefined, commit?: string): string | undefined {
  if (typed === '--version') return versionOf(commit);
  return HELP.has(typed) ? helpOn(name) : undefined;
}
