/** Which extensions a project needs by its own file, and what it says there once another one is installed. */
import { address } from '#calls/shapes/address.ts';
import type { Asks } from './asked-for.ts';
import { saysIn } from './says.ts';
import { refuseOther } from './fits.ts';
import type { InstalledExtension } from './extension.ts';
import * as formats from './formats.ts';
import { PROJECT } from './places.ts';
import { isFromElsewhere, repoIn } from './repo.ts';
import { isOlder } from './version.ts';
import { refusedAt } from './write.ts';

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
export async function neededBy({ contents }: Pick<Asks, 'contents'>): Promise<readonly Wanted[]> {
  const content = (await contents([PROJECT])).get(PROJECT) ?? { code: 'ENOENT' };
  if ('code' in content) throw refusedAt(PROJECT, content);
  const says = content.toString();
  refuseOther(() => says);
  return saysIn(formats.project, PROJECT, says).extensions;
}

/**
 * Whether every project can use it without listing it: it comes with Glopper and brings no types of work. Each project chooses those
 * for itself. This is the only place that says so.
 */
export const isInEvery = ({ origin, forWork }: Pick<InstalledExtension, 'origin' | 'forWork'>): boolean =>
  origin === 'Glopper' && (forWork?.types ?? []).length === 0;

/** Of those that come with Glopper, the ones that a project has to list like any other. */
export const chosenIn = (own: readonly InstalledExtension[]): InstalledExtension[] =>
  own.filter((one) => !isInEvery(one));

/** One that another extension of the project needs, in this version or a newer one. */
export interface NewNeed extends New {
  readonly atLeast: string;
}

/** `isAdded` says that the project also needs it when it didn't before. */
export interface Adding {
  readonly isAdded: boolean;
}

const versionIn = ({ extensions }: formats.Project, id: string) => extensions.find((one) => one.id === id)?.version;

/** The same with all that this one needs, each before whatever needs it. The project lists those too, so that everybody gets them. */
export function needingAll(
  now: formats.Project,
  { installing, needed }: { readonly installing: New; readonly needed: readonly NewNeed[] },
  adding: Adding,
): formats.Project | undefined {
  const isListed = adding.isAdded || versionIn(now, installing.extension.id) !== undefined;
  const isFine = (all: formats.Project, { extension: { id }, atLeast }: NewNeed) => {
    const version = versionIn(all, id);
    return version !== undefined && !isOlder(version, atLeast);
  };
  const withThem = (isListed ? needed : []).reduce(
    (all, one) => (isFine(all, one) ? all : (needing(all, one, { isAdded: true }) ?? all)),
    now,
  );
  const then = needing(withThem, installing, adding) ?? withThem;
  return then === now ? undefined : then;
}

/** What the project says once this one is installed, or nothing when that is the same as now. */
export function needing(now: formats.Project, installing: New, { isAdded }: Adding): formats.Project | undefined {
  const { extensions } = now;
  const at = extensions.findIndex(({ id }) => id === installing.extension.id);
  if (at < 0 && !isAdded) return undefined;
  const needed = newlyNeeded(usable(extensions[at]), installing);
  return needed && { ...now, extensions: at < 0 ? [...extensions, needed] : extensions.with(at, needed) };
}
