/** The extensions that are on this computer, and those that a library lists. */
import { useEffect, useRef } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, type Installed, type Listed } from '#page/data/settings.ts';
import { useNewer, useUpdate, useUpdates, useUpdatingAll } from '#page/data/updates.ts';
import type { Asks } from '#page/pieces/prompt.tsx';
import { ExtensionRow, type Deed } from './extension-row.tsx';

/** Why the tools of an extension can't run yet, by its ID. Only installing it says so. */
export type Notes = Readonly<Record<string, string | undefined>>;
export type SetNotes = (change: (before: Notes) => Notes) => void;

export interface AroundRows {
  project: ProjectId | undefined;
  notes: Notes;
  setNotes: SetNotes;
}

export const hasWords = (words: string, ...texts: readonly (string | undefined)[]) =>
  texts.join('\n').toLowerCase().includes(words.trim().toLowerCase());

/** Where one is from that has no repo. The place itself is there when you point at it. */
const placeOf = ({ from, isLinked, isBuiltIn }: Installed) => {
  if (isBuiltIn === true) return 'Built-in';
  return from === undefined ? undefined : (
    <span title={from}>{isLinked ? 'Linked from a folder' : 'Installed from a ZIP file'}</span>
  );
};

export const whatsNew = (repo: string) => ({ name: 'What’s new', href: `${repo}/releases` });
export const openRepo = (repo: string) => ({ name: 'Open repo', href: repo });

/** What names it, such as one that is missing. */
export const usedBy = ({ usedBy: names }: Installed) => (names === undefined ? undefined : `Used by ${names}`);

/** A row that goes to another section is made anew there, and takes back the focus it had. One that is gone hands it on. */
export class Moved {
  #id: string | undefined;
  #beside: Element | null | undefined;
  readonly leave = (id: string, row: HTMLElement | null) => {
    this.#id = id;
    const all = [...(row?.closest('dialog')?.querySelectorAll('li') ?? [])];
    const at = all.findIndex((one) => one === row);
    this.#beside = all[at + 1] ?? all[at - 1];
  };
  readonly arrive = (id: string, row: HTMLElement | null) => {
    if (this.#id === id) this.#focus(row);
  };
  /** Told which are there now. */
  readonly are = (ids: readonly string[]) => {
    if (this.#id !== undefined && !ids.includes(this.#id)) this.#focus(this.#beside);
  };
  #focus(row: Element | null | undefined) {
    this.#id = undefined;
    if (document.activeElement === document.body) row?.querySelector('button')?.focus();
  }
}

export const deedOf = {
  add: { does: 'add', name: 'Add to project' },
  install: { does: 'install', name: 'Install' },
  leave: { does: 'leave', name: 'Remove from project' },
  uninstall: { does: 'uninstall', name: 'Uninstall' },
} as const satisfies Record<string, Pick<Deed, 'does' | 'name'>>;

/** Its row, and what goes to another section from there. */
export function useMoving(id: string, moved: Moved) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => moved.arrive(id, row.current), [id, moved]);
  const moving = (work: () => void) => () => {
    moved.leave(id, row.current);
    work();
  };
  return { row, moving };
}

interface InstalledProps {
  one: Installed;
  /** The same in a library. */
  listed: Listed | undefined;
  note: string | undefined;
  project: ProjectId | undefined;
  moved: Moved;
}

export function InstalledRow({ one, listed, note, project, moved }: InstalledProps) {
  const { id, name, version, about, problems, isUsed, isOther, isMissing, isUsable, isBuiltIn } = one;
  const repo = one.repo ?? listed?.repo;
  const { row, moving } = useMoving(id, moved);
  const doing = useDoing(project);
  const update = useUpdate(project);
  const isUpdatingAll = useUpdatingAll();
  const newest = useNewer().find((other) => other.id === id);
  const { isUpdating, failure } = useUpdates()(newest ?? { id });
  const newer = isMissing ? undefined : newest; // the project has to have it first
  const deeds: Deed[] = [];
  if (newer)
    deeds.push({
      does: 'update',
      name: `Update to ${newer.version}`,
      look: 'main',
      onChoose: () => {
        doing.forget();
        update(newer);
      },
    });
  if (!isUsed && isUsable && project !== undefined)
    deeds.push({ ...deedOf.add, ...(isMissing && { look: 'main' }), onChoose: moving(doing.add(id)) });
  return (
    <ExtensionRow
      ref={row}
      name={name}
      says={about ?? listed?.about}
      facts={[isBuiltIn === true ? undefined : version, listed?.by, placeOf(one), isMissing ? usedBy(one) : undefined]}
      problems={note === undefined ? problems : [...problems, note]}
      failures={[doing.failure, failure]}
      running={isUpdating ? 'update' : doing.running}
      isBusy={isUpdating || isUpdatingAll || doing.running !== undefined}
      deeds={deeds}
      links={[...(newer ? [whatsNew(newer.repo)] : []), ...(repo === undefined ? [] : [openRepo(repo)])]}
      last={[
        ...(isUsed ? [{ ...deedOf.leave, onChoose: moving(doing.leave(id)), asks: whetherToLeave(one) }] : []),
        // The project uses another one than this, and what comes with Glopper stays
        ...(isBuiltIn === true || (isUsed && !isOther)
          ? []
          : [{ ...deedOf.uninstall, onChoose: moving(doing.uninstall(id)), asks: whetherToUninstall(one) }]),
      ]}
    />
  );
}

/** Nothing when nobody would miss it. */
export const whetherToLeave = (one: Installed): Asks | undefined =>
  one.usedBy === undefined
    ? undefined
    : {
        title: `Remove ${one.name} from this project?`,
        isDangerous: true,
        says: `${usedBy(one)}. Nothing is deleted.`,
      };

const whetherToUninstall = ({ name, others }: Installed): Asks => ({
  title: `Uninstall ${name} from this computer?`,
  isDangerous: true,
  ...(others.length > 0 && { says: `Used in ${others.join(', ')}` }),
});

/** Keeps why the tools of an extension can't run yet, or that they can. */
export const telling = (id: string, setNotes: SetNotes) => (why?: string) =>
  setNotes((before) => ({
    ...before,
    [id]: why === undefined ? undefined : `The extension was installed, but its tools couldn’t be set up: ${why}`,
  }));

/** Whether it is on this computer, or why it can't be installed, such as when the project has another one with this ID. */
export function standingOf({ id, repo }: Pick<Listed, 'id' | 'repo'>, all: readonly Installed[]) {
  const known = all.find((one) => one.id === id);
  // One from a folder or a file doesn't say its repo, and still is the one with this ID
  const isSame =
    (known?.repo ?? (known?.isHere === true ? repo : known?.from) ?? repo).toLowerCase() === repo.toLowerCase();
  return { isInstalled: known?.isHere === true && isSame, taken: isSame ? undefined : known?.taken };
}

interface ListedProps {
  /** The ID of the one that lists it. */
  library: string;
  one: Listed;
  standing: ReturnType<typeof standingOf>;
  note: string | undefined;
  project: ProjectId | undefined;
  setNotes: SetNotes;
}

export function ListedRow({ library, one, standing, note, project, setNotes }: ListedProps) {
  const { id, name, about, by, repo } = one;
  const { isInstalled, taken } = standing;
  const { install, running, failure } = useDoing(project);
  const can = !isInstalled && taken === undefined;
  const known = isInstalled ? note : taken;
  return (
    <ExtensionRow
      name={name}
      says={about}
      facts={[by]}
      problems={known === undefined ? [] : [known]}
      failures={[failure]}
      running={running}
      isBusy={running !== undefined}
      deeds={can ? [{ ...deedOf.install, onChoose: install({ library, id }, telling(id, setNotes)) }] : []}
      links={[whatsNew(repo), openRepo(repo)]}
      instead={isInstalled ? <span className="text-soft">Installed</span> : undefined}
    />
  );
}
