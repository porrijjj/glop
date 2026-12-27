/** One extension in Settings, in the same shape wherever it is listed: what it is, the one thing to do now, and the rest behind the dots. */
import { useEffect, useRef, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, type Installed, type Listed } from '#page/data/settings.ts';
import { useNewer, useUpdate } from '#page/data/updates.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entry, More } from '#page/pieces/entry.tsx';
import { Problems } from '#page/pieces/notice.tsx';
import { Facts } from './facts.tsx';
import { Failed, UpdateExtension } from './updates.tsx';

/** Why the tools of an extension can't run yet, by its ID. Only installing it says so. */
export type Notes = Readonly<Record<string, string | undefined>>;
export type SetNotes = (change: (before: Notes) => Notes) => void;

export const hasWords = (words: string, ...texts: readonly (string | undefined)[]) =>
  texts.join('\n').toLowerCase().includes(words.trim().toLowerCase());

/** Where one is from that has no repo. The place itself is there when you point at it. */
const placeOf = ({ from, isLinked }: Installed) =>
  from === undefined ? undefined : (
    <span title={from}>{isLinked ? 'Linked from a folder' : 'Installed from a ZIP file'}</span>
  );

export const whatsNew = (repo: string) => ({ name: 'What’s new', href: `${repo}/releases` });
export const openRepo = (repo: string) => ({ name: 'Open repo', href: repo });

/** What names one that is missing. */
export const usedBy = ({ usedBy: names }: Installed) => (names === undefined ? undefined : `Used by ${names}`);

interface NoticeProps {
  problems?: readonly string[];
  note: string | undefined;
  failed: string | undefined;
}

export function Wrong({ problems, note, failed }: NoticeProps) {
  const all = [...(problems ?? []), ...(note === undefined ? [] : [note])];
  return (
    <>
      {all.length > 0 && <Problems problems={all} />}
      <Failed why={failed} />
    </>
  );
}

interface InstalledProps {
  one: Installed;
  /** The same in a library. */
  listed: Listed | undefined;
  note: string | undefined;
  project: ProjectId | undefined;
  moved: Moved;
}

/** A row that goes to the other section is made anew there, so it takes back the focus it had. */
export class Moved {
  #id: string | undefined;
  readonly leave = (id: string) => {
    this.#id = id;
  };
  readonly arrive = (id: string, row: HTMLElement | null) => {
    if (this.#id !== id) return;
    this.#id = undefined;
    if (document.activeElement === document.body) row?.querySelector('button')?.focus();
  };
}

export function InstalledRow({ one, listed, note, project, moved }: InstalledProps) {
  const { id, name, version, about, problems, isUsed, isMissing } = one;
  const repo = one.repo ?? listed?.repo;
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => moved.arrive(id, row.current), [id, moved]);
  const doing = useDoing(project);
  const update = useUpdate(id, project);
  const isBusy = doing.isBusy || update.isBusy;
  const moving = (work: () => void) => () => {
    moved.leave(id);
    work();
  };
  const newest = useNewer().find((other) => other.id === id);
  const newer = isMissing ? undefined : newest; // the project has to have it first
  const add =
    !isUsed && project !== undefined ? { name: 'Add to project', onChoose: moving(doing.add(id)) } : undefined;
  return (
    <Entry
      ref={row}
      name={name}
      says={about ?? listed?.about}
      quiet={<Facts all={[version, listed?.by, placeOf(one), usedBy(one)]} />}
      notice={<Wrong problems={problems} note={note} failed={doing.failed ?? update.failed} />}
    >
      {newer ? (
        <UpdateExtension id={id} project={project} to={newer.version} off={doing.isBusy} />
      ) : (
        add && (
          <Button look={isMissing ? 'main' : 'usual'} off={isBusy} onClick={add.onChoose}>
            {add.name}
          </Button>
        )
      )}
      <More
        name={name}
        off={isBusy}
        deeds={[
          ...(newer && add ? [add] : []),
          ...(newer ? [whatsNew(newer.repo)] : []),
          ...(repo === undefined ? [] : [openRepo(repo)]),
        ]}
        last={
          isUsed
            ? { name: 'Remove from project', onChoose: moving(doing.leave(id)) }
            : { name: 'Uninstall', onChoose: doing.uninstall(id), asks: whetherToUninstall(one) }
        }
      />
    </Entry>
  );
}

const whetherToUninstall = ({ name, others }: Installed): ReactNode => (
  <>
    <p>Uninstall {name} from this computer?</p>
    {others.length > 0 && <p className="text-soft">Used in {others.join(', ')}</p>}
  </>
);

/** Keeps why the tools of an extension can't run yet, or that they can. */
export const telling = (id: string, setNotes: SetNotes) => (why: string | undefined) =>
  setNotes((before) => ({ ...before, [id]: why === undefined ? undefined : `Tools unavailable: ${why}` }));

interface ListedProps {
  /** The ID of the one that lists it. */
  library: string;
  one: Listed;
  isInstalled: boolean;
  note: string | undefined;
  project: ProjectId | undefined;
  setNotes: SetNotes;
}

export function ListedRow({ library, one, isInstalled, note, project, setNotes }: ListedProps) {
  const { id, name, about, by, repo } = one;
  const { install, isInstalling, isBusy, failed } = useDoing(project);
  return (
    <Entry name={name} says={about} quiet={by} notice={<Wrong note={isInstalled ? note : undefined} failed={failed} />}>
      {isInstalled ? (
        <span className="text-soft">Installed</span>
      ) : (
        <Button off={isBusy} onClick={install(library, id, telling(id, setNotes))}>
          {isInstalling ? 'Installing…' : 'Install'}
        </Button>
      )}
      <More name={name} off={isBusy} deeds={[whatsNew(repo), openRepo(repo)]} />
    </Entry>
  );
}
