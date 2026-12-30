/** An extension is there once for all projects of this computer, so another one can't just take its place. */
import type { InstalledExtension } from '#backend/files/extension.ts';
import { isOlder } from '#backend/files/version.ts';
import { NotSaved } from '#backend/files/write.ts';
import { goesFirst } from '#backend/rules/way-out.ts';
import { ownersOf, takenFrom } from './endings.ts';
import { findExtensions, type Known, list } from './installed.ts';
import { holds, projectsWith } from './needing.ts';

/** The same for every version from there. Only a repo on GitHub has its version behind `/tree/`. */
const sourceIn = (from: string) =>
  from.startsWith('https://github.com/')
    ? from.replace(/(?:\/tree\/|#sha256=).*$/u, '').toLowerCase()
    : from.replace(/#sha256=[0-9a-f]{64}$/u, '');

const isFrom = (place: string, { from, folder }: Known) =>
  from === undefined ? place === folder : sourceIn(place) === sourceIn(from);

const isHeld = async (project: string | undefined, known: Known | undefined): Promise<boolean> =>
  project !== undefined && known !== undefined && (await holds(project, known));

/** Those that come with Glopper are always there, as they are. */
export function refuseOwn(own: readonly InstalledExtension[], id: string | undefined): void {
  const found = own.find((one) => one.id === id);
  if (found)
    throw new NotSaved(`${found.name} (${found.id}) is built into Glopper and cannot be replaced or uninstalled`, {
      isFinal: true,
    });
}

/**
 * Refuses one that wants what another has, so that nobody wonders which of them shows a file. What it has already, no other
 * has, so a new version of it keeps that. `settings` is for Settings, with the project that is open there.
 */
export async function refuseTaken(
  home: string,
  own: readonly InstalledExtension[],
  extension: InstalledExtension,
  settings?: { readonly project: string | undefined },
): Promise<void> {
  const taken = takenFrom(extension, ownersOf([...own, ...findExtensions(home)()]));
  if (taken.length === 0) return;
  const inWay = [...new Set(taken.map(({ by }) => by))].filter((by) => !own.includes(by));
  const called = `${extension.name} ${extension.version ?? ''}`;
  if (settings) {
    const why = taken.map(({ by, ending }) => `${by.name} already handles ${ending} files`).join(' and ');
    const namesOf = (some: typeof inWay) => some.map(({ name }) => name);
    const all = list.read(home);
    const used: typeof inWay = [];
    for (const one of inWay) {
      const known = all.find(({ id }) => id === one.id);
      if (await isHeld(settings.project, known)) used.push(one);
    }
    const first = inWay.length === 0 ? '' : ` ${goesFirst(namesOf(inWay), namesOf(used))}.`;
    throw new NotSaved(`${called} can’t be installed because ${why}.${first}`, { isFinal: true });
  }
  throw new NotSaved(
    [
      `${called} cannot be installed alongside your current extensions`,
      ...taken.map(({ by, ending }) => `${by.name} (${by.id}) already handles ${ending}`),
      ...inWay.map(({ id, name }) => `To uninstall ${name} from this computer, run glopper uninstall ${id}`),
    ].join('\n'),
    { isFinal: true },
  );
}

/** What to type to get one in any case, however it is called there. */
export const replacing = (said: string): string => `glopper install ${/\s/u.test(said) ? `"${said}"` : said} --replace`;

export interface Next {
  readonly extension: InstalledExtension;
  /** Its address, or the folder it is used from. */
  readonly place: string;
}

/**
 * Refuses one from somewhere else, and an older one. `project` is the one that somebody is in, and `command` goes on anyway.
 * Settings has none.
 */
export async function refuseAnother(
  home: string,
  { extension, place }: Next,
  { project, command }: { readonly project: string | undefined; readonly command?: string },
): Promise<void> {
  const { id, name, version = '' } = extension;
  const known = list.read(home).find((one) => one.id === id);
  const now = findExtensions(home)().find((one) => one.id === id);
  if (!known || !now) return;
  const isBack = known.from !== undefined && now.version !== undefined && isOlder(version, now.version);
  if (isFrom(place, known) && !isBack) return;
  const users = await projectsWith(home, id, project);
  if (command === undefined) {
    const by = users.length === 0 ? '' : ` (used by ${users.join(', ')})`;
    const isUsed = await isHeld(project, known);
    const first = goesFirst(['it'], isUsed ? ['it'] : []);
    const source = (known.from ?? known.folder).replaceAll(/^https:\/\/|(?:\/tree\/|#sha256=).*$/gu, '');
    throw new NotSaved(
      isFrom(place, known)
        ? `${now.name} ${now.version ?? ''} is already installed, which is newer than ${version}. ${first} if you want the older version.`
        : `${now.name} is already installed from ${source}${by}. ${first}${isUsed ? '' : ' to install this one'}.`,
      { isFinal: true },
    );
  }
  throw new NotSaved(
    [
      `${now.name} ${now.version ?? `(${id})`} is already installed from ${known.from ?? known.folder}; ${place} provides ${name} ${version}${isBack ? ' (older)' : ''}`,
      `All projects on this computer share one copy of ${id}${users.length === 0 ? '' : ` (used by: ${users.join(', ')})`}`,
      `To replace it for all projects, run ${command}`,
    ].join('\n'),
    { isFinal: true },
  );
}
