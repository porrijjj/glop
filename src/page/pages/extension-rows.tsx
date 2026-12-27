/** One extension in Settings: what it is, where it is from, and what can be done with it. */
import { Fragment, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, useNewer, type Installed, type Listed } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entry } from '#page/pieces/entry.tsx';
import { Problems } from '#page/pieces/notice.tsx';
import { RepoLink } from './repo-link.tsx';
import { Failed, UpdateExtension } from './updates.tsx';

/** `library` is the ID of the one that lists it. */
export type InLibrary = Listed & { library: string };
/** Why the tools of an extension can't run yet, by its ID. */
export type Notes = Readonly<Record<string, string | undefined>>;

interface Shared {
  project: ProjectId | undefined;
  setNotes: (change: (before: Notes) => Notes) => void;
}

/** Small facts in one line. */
const Facts = ({ all }: { all: readonly ReactNode[] }) =>
  all
    .filter((one) => one !== undefined)
    .map((one, i) => (
      // oxlint-disable-next-line react/no-array-index-key -- they never change their order
      <Fragment key={i}>
        {i > 0 && ' · '}
        {one}
      </Fragment>
    ));

function placeOf({ repo, from, isLinked }: Installed): ReactNode {
  if (repo !== undefined) return <RepoLink repo={repo} />;
  if (from === undefined) return undefined;
  return isLinked ? `Used from the folder ${from}` : `Installed from ${from}`;
}

interface InstalledProps extends Shared {
  one: Installed;
  /** The same in a library. */
  listed: InLibrary | undefined;
  note: string | undefined;
}

export function InstalledRow({ one, listed, note, project, setNotes }: InstalledProps) {
  const { id, name, version, about, problems, isHere, isUsed } = one;
  const doing = useDoing(project);
  const newer = useNewer().find((other) => other.id === id);
  const all = [...problems, ...(note === undefined ? [] : [note])];
  const own = version === undefined ? undefined : `Version ${version}`;
  return (
    <Entry
      name={name}
      says={about ?? listed?.about}
      quiet={<Facts all={[own, listed?.by, placeOf(one), newer && `Version ${newer.version} is ready`]} />}
      notice={
        <>
          {all.length > 0 && <Problems problems={all} />}
          <Failed why={doing.failed} />
        </>
      }
    >
      {isHere && newer && <UpdateExtension newer={newer} doing={doing} />}
      {!isHere && listed && <Install one={listed} doing={doing} setNotes={setNotes} />}
      {isUsed ? (
        <Button off={doing.isBusy} onClick={doing.leave(id)}>
          Remove from project
        </Button>
      ) : (
        <>
          {project !== undefined && (
            <Button off={doing.isBusy} onClick={doing.add(id)}>
              Add to project
            </Button>
          )}
          <Button off={doing.isBusy} onClick={doing.uninstall(id)}>
            Uninstall
          </Button>
        </>
      )}
    </Entry>
  );
}

export function AvailableRow({ one, project, setNotes }: Shared & { one: InLibrary }) {
  const doing = useDoing(project);
  return (
    <Entry
      name={one.name}
      says={one.about}
      quiet={<Facts all={[one.by, <RepoLink key="repo" repo={one.repo} />]} />}
      notice={<Failed why={doing.failed} />}
    >
      <Install one={one} doing={doing} setNotes={setNotes} />
    </Entry>
  );
}

interface InstallProps extends Pick<Shared, 'setNotes'> {
  one: InLibrary;
  doing: ReturnType<typeof useDoing>;
}

const Install = ({ one: { library, id }, doing: { install, isInstalling, isBusy }, setNotes }: InstallProps) => (
  <Button
    off={isBusy}
    onClick={install(library, id, (why) =>
      setNotes((before) => ({ ...before, [id]: why === undefined ? undefined : `Its tools can’t run yet. ${why}` })),
    )}
  >
    {isInstalling ? 'Installing…' : 'Install'}
  </Button>
);
