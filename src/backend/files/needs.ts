/** Which extensions a project needs by its own file, and what it says there once another one is installed. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { address } from '#calls/shapes/address.ts';
import { saysIn } from './change.ts';
import { refuseOther } from './fits.ts';
import * as formats from './formats.ts';
import { PROJECT } from './places.ts';
import { isFromElsewhere, repoIn } from './repo.ts';
import { isOlder } from './version.ts';
import { inWords } from './write.ts';

export type Wanted = formats.Project['extensions'][number];

/** One that a project may need from then on. */
export interface New {
  readonly extension: { readonly id: string; readonly version?: string | undefined };
  /** Its address, unless it is from a folder. */
  readonly from: string | undefined;
}

/** Whether the project gets it from somewhere else than this repo. Nothing here ever sends everybody else to another one. */
export function isElsewhere(before: Wanted | undefined, from: string | undefined): boolean {
  const repo = repoIn(from);
  return repo !== undefined && isFromElsewhere(before?.from, repo);
}

/** What the project needs from now on, when that is something else than before. */
function newlyNeeded(before: Wanted | undefined, { extension, from }: New): Wanted | undefined {
  const { id, version } = extension;
  if (version === undefined || (before && isOlder(version, before.version))) return undefined;
  if (isElsewhere(before, from)) return undefined;
  if (before && (from === undefined || from === before.from)) return undefined;
  return { id, version, ...(from !== undefined && { from }) };
}

/** The same without an address that is none, so a right one can take its place. */
function usable(one: Wanted | undefined): Wanted | undefined {
  if (one?.from === undefined || address.safeParse(one.from).success) return one;
  return { id: one.id, version: one.version };
}

/** What it needs, as its file says it right now, since what Glopper has seen of that can be older. Refuses while nobody can read it. */
export function needsNow(root: string): readonly Wanted[] {
  const says = () => readFileSync(join(root, PROJECT), 'utf8');
  return inWords(root, () => {
    refuseOther(says);
    return saysIn(formats.project, PROJECT, says()).extensions;
  });
}

/** `isAdded` says that the project also needs it when it didn't before. */
export interface Adding {
  readonly isAdded: boolean;
}

/** What the project says once this one is installed, or nothing when that is the same as now. */
export function needing(now: formats.Project, installing: New, { isAdded }: Adding): formats.Project | undefined {
  const { extensions } = now;
  const at = extensions.findIndex(({ id }) => id === installing.extension.id);
  if (at < 0 && !isAdded) return undefined;
  const needed = newlyNeeded(usable(extensions[at]), installing);
  return needed && { ...now, extensions: at < 0 ? [...extensions, needed] : extensions.with(at, needed) };
}
