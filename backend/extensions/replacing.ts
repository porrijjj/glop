/** An extension is there once for all projects of this computer, so another one can't just take its place. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { InstalledExtension } from '#backend/files/extension.ts';
import { parsed, Unreadable } from '#backend/files/json.ts';
import { knownOn } from '#backend/files/known.ts';
import { PROJECT } from '#backend/files/places.ts';
import { isOlder } from '#backend/files/version.ts';
import { NotSaved } from '#backend/files/write.ts';
import { findExtensions, type Known, list } from './installed.ts';

const NEEDS = z.looseObject({ extensions: z.array(z.looseObject({ id: z.string() })) });

/** Only what a project says itself. One that nobody can read right now is no reason to stop. */
function uses(project: string, id: string): boolean {
  try {
    const { data } = NEEDS.safeParse(parsed(readFileSync(join(project, PROJECT), 'utf8')));
    return data?.extensions.some((one) => one.id === id) === true;
  } catch (error) {
    if (error instanceof Unreadable || (error instanceof Error && 'code' in error)) return false;
    throw error;
  }
}

/** The same for every version from there. */
const sourceIn = (from: string) => {
  if (!from.startsWith('https:')) return from;
  const source = from.replace(/(?:\/tree\/|#sha256=).*$/u, '');
  return source.startsWith('https://github.com/') ? source.toLowerCase() : source;
};

const isFrom = (place: string, { from, folder }: Known) =>
  from === undefined ? place === folder : sourceIn(place) === sourceIn(from);

/** Those that come with glop are always there, as they are. */
export function refuseOwn(own: readonly InstalledExtension[], id: string | undefined): void {
  const found = own.find((one) => one.id === id);
  if (found) throw new NotSaved(`${found.name} (${found.id}) comes with glop, so it stays as it is`);
}

/** What to type to get one in any case, however it is called there. */
export const replacing = (said: string): string => `glop install ${/\s/u.test(said) ? `"${said}"` : said} --replace`;

export interface Next {
  readonly extension: InstalledExtension;
  /** Its address, or the folder it is used from. */
  readonly place: string;
}

/** Refuses one from somewhere else, and an older one. `project` is the one that somebody is in, and `command` goes on anyway. */
export function refuseAnother(
  home: string,
  { extension, place }: Next,
  { project, command }: { readonly project: string | undefined; readonly command: string },
): void {
  const { id, name, version = '' } = extension;
  const known = list.read(home)?.find((one) => one.id === id);
  const now = findExtensions(home)().find((one) => one.id === id);
  if (!known || !now) return;
  const isBack = known.from !== undefined && now.version !== undefined && isOlder(version, now.version);
  if (isFrom(place, known) && !isBack) return;
  const projects = new Set([...(project === undefined ? [] : [project]), ...knownOn(home).map(({ folder }) => folder)]);
  const users = [...projects].filter((one) => uses(one, id));
  throw new NotSaved(
    [
      `${now.name} ${now.version ?? `(${id})`} from ${known.from ?? known.folder} is installed, and ${place} has ${name} ${version}${isBack ? ', which is older' : ''}`,
      `All projects on this computer share one ${id}${users.length === 0 ? '' : `, and these need it: ${users.join(', ')}`}`,
      `To replace it for all of them, use ${command}`,
    ].join('\n'),
  );
}
