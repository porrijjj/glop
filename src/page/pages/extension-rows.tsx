/** One extension in Settings, in the same shape wherever it is listed: what it is, the one thing to do now, and the rest behind the dots. */
import type { ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, useNewer, type Installed, type Listed, type Newer } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entry, More } from '#page/pieces/entry.tsx';
import { Problems } from '#page/pieces/notice.tsx';
import { Facts } from './facts.tsx';
import { Failed } from './updates.tsx';

/** `library` is the ID of the one that lists it. */
export type InLibrary = Listed & { library: string };
/** Why the tools of an extension can't run yet, by its ID. */
export type Notes = Readonly<Record<string, string | undefined>>;
type Doing = ReturnType<typeof useDoing>;

interface Shared {
  project: ProjectId | undefined;
  setNotes: (change: (before: Notes) => Notes) => void;
}

/** Where one is from that has no repo. The place itself is there when you point at it. */
const placeOf = ({ from, isLinked }: Installed) =>
  from === undefined ? undefined : (
    <span title={from}>{isLinked ? 'Linked from a folder' : 'Installed from a ZIP file'}</span>
  );

const updateTo = ({ version }: Newer) => `Update to ${version}`;
const openRepo = (repo: string | undefined) => (repo === undefined ? [] : [{ name: 'Open repo', href: repo }]);

interface InstalledProps extends Shared {
  one: Installed;
  /** The same in a library. */
  listed: InLibrary | undefined;
  note: string | undefined;
}

export function InstalledRow({ one, listed, note, project, setNotes }: InstalledProps) {
  const { id, name, version, about, repo, problems, isHere, isUsed } = one;
  const doing = useDoing(project);
  const newer = useNewer().find((other) => other.id === id);
  const all = [...problems, ...(note === undefined ? [] : [note])];
  const canAdd = !isUsed && project !== undefined;
  const update = newer && { name: updateTo(newer), onChoose: doing.update(id) };
  return (
    <Entry
      name={name}
      says={about ?? listed?.about}
      quiet={<Facts all={[version, listed?.by, placeOf(one)]} />}
      notice={
        <>
          {all.length > 0 && <Problems problems={all} />}
          <Failed why={doing.failed} />
        </>
      }
    >
      {canAdd ? (
        <Button off={doing.isBusy} onClick={doing.add(id)}>
          {doing.isUpdating ? 'Updating…' : 'Add to project'}
        </Button>
      ) : isHere ? (
        update && (
          <Button look="main" off={doing.isBusy} onClick={update.onChoose}>
            {doing.isUpdating ? 'Updating…' : update.name}
          </Button>
        )
      ) : (
        listed && <Install one={listed} doing={doing} setNotes={setNotes} />
      )}
      <More
        name={name}
        off={doing.isBusy}
        deeds={[
          ...(canAdd && update ? [update] : []),
          ...(newer ? [{ name: 'What’s new', href: `${newer.repo}/releases` }] : []),
          ...openRepo(repo ?? listed?.repo),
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

export function AvailableRow({ one, project, setNotes }: Shared & { one: InLibrary }) {
  const doing = useDoing(project);
  const { name, about, by, repo } = one;
  return (
    <Entry name={name} says={about} quiet={by} notice={<Failed why={doing.failed} />}>
      <Install one={one} doing={doing} setNotes={setNotes} />
      <More name={name} off={doing.isBusy} deeds={openRepo(repo)} />
    </Entry>
  );
}

interface InstallProps extends Pick<Shared, 'setNotes'> {
  one: InLibrary;
  doing: Doing;
}

const Install = ({ one: { library, id }, doing: { install, isInstalling, isBusy }, setNotes }: InstallProps) => (
  <Button
    off={isBusy}
    onClick={install(library, id, (why) =>
      setNotes((before) => ({ ...before, [id]: why === undefined ? undefined : `Tools unavailable: ${why}` })),
    )}
  >
    {isInstalling ? 'Installing…' : 'Install'}
  </Button>
);
