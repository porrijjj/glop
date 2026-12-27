/** One extension in Settings, in the same shape wherever it is listed: what it is, the one thing to do now, and the rest behind the dots. */
import type { ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, useNewer, type Installed, type Listed } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entry, More } from '#page/pieces/entry.tsx';
import { Problems } from '#page/pieces/notice.tsx';
import { Facts } from './facts.tsx';
import { Failed } from './updates.tsx';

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

const whatsNew = (repo: string) => ({ name: 'What’s new', href: `${repo}/releases` });
const openRepo = (repo: string) => ({ name: 'Open repo', href: repo });

interface NoticeProps {
  problems?: readonly string[];
  note: string | undefined;
  failed: string | undefined;
}

function Wrong({ problems, note, failed }: NoticeProps) {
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
}

export function InstalledRow({ one, listed, note, project }: InstalledProps) {
  const { id, name, version, about, problems, isUsed } = one;
  const repo = one.repo ?? listed?.repo;
  const doing = useDoing(project);
  const newer = useNewer().find((other) => other.id === id);
  const add = !isUsed && project !== undefined ? { name: 'Add to project', onChoose: doing.add(id) } : undefined;
  return (
    <Entry
      name={name}
      says={about ?? listed?.about}
      quiet={<Facts all={[version, listed?.by, placeOf(one), isUsed ? 'In this project' : undefined]} />}
      notice={<Wrong problems={problems} note={note} failed={doing.failed} />}
    >
      {newer ? (
        <Button look="main" off={doing.isBusy} onClick={doing.update(id)}>
          {doing.isUpdating ? 'Updating…' : `Update to ${newer.version}`}
        </Button>
      ) : (
        add && (
          <Button off={doing.isBusy} onClick={add.onChoose}>
            {add.name}
          </Button>
        )
      )}
      <More
        name={name}
        off={doing.isBusy}
        deeds={[
          ...(newer && add ? [add] : []),
          ...(newer ? [whatsNew(newer.repo)] : []),
          ...(repo === undefined ? [] : [openRepo(repo)]),
        ]}
        last={
          isUsed
            ? { name: 'Remove from project', onChoose: doing.leave(id) }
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
  const told = (why: string | undefined) =>
    setNotes((before) => ({ ...before, [id]: why === undefined ? undefined : `Tools unavailable: ${why}` }));
  return (
    <Entry name={name} says={about} quiet={by} notice={<Wrong note={isInstalled ? note : undefined} failed={failed} />}>
      {isInstalled ? (
        <span className="text-soft">Installed</span>
      ) : (
        <Button off={isBusy} onClick={install(library, id, told)}>
          {isInstalling ? 'Installing…' : 'Install'}
        </Button>
      )}
      <More name={name} off={isBusy} deeds={[whatsNew(repo), openRepo(repo)]} />
    </Entry>
  );
}
