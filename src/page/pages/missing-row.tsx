/** An extension that the open project needs and that isn't on this computer. */
import { useEffect, useRef } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, type InLibrary, type Installed } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { Entry, More } from '#page/pieces/entry.tsx';
import { WebLink } from '#page/pieces/web-link.tsx';
import { type Moved, openRepo, type SetNotes, telling, usedBy, whatsNew, Wrong } from './extension-rows.tsx';
import { Facts } from './facts.tsx';

interface Props {
  one: Installed;
  /** The same in a library. Only such a one has a button, since the address in a project can be from anybody. */
  listed: InLibrary | undefined;
  /** Why nobody can tell what the libraries list. */
  why: string | undefined;
  isLoading: boolean;
  project: ProjectId | undefined;
  moved: Moved;
  setNotes: SetNotes;
}

const ofNobody = (id: string) =>
  `This extension is not in a library you trust. To install it anyway, run glopper install ${id}`;

export function MissingRow({ one, listed, why, isLoading, project, moved, setNotes }: Props) {
  const { id, isUsed } = one;
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => moved.arrive(id, row.current), [id, moved]);
  const { install, leave, isInstalling, isBusy, failed } = useDoing(project);
  const repo = one.repo ?? listed?.repo;
  const address = one.repo ?? one.from;
  const problems = listed || isLoading ? [] : [why ?? one.problems[0] ?? ofNobody(id)];
  const moving = (work: () => void) => () => {
    moved.leave(id);
    work();
  };
  const link =
    listed || address === undefined ? undefined : <WebLink href={address}>{address.replace('https://', '')}</WebLink>;
  return (
    <Entry
      ref={row}
      name={listed?.name ?? one.name}
      says={listed?.about}
      quiet={<Facts all={[listed?.by, link, usedBy(one)]} />}
      notice={<Wrong problems={problems} note={undefined} failed={failed} />}
    >
      {listed && (
        <Button look="main" off={isBusy} onClick={moving(install(listed.library, id, telling(id, setNotes)))}>
          {isInstalling ? 'Installing…' : 'Install'}
        </Button>
      )}
      <More
        name={listed?.name ?? one.name}
        off={isBusy}
        deeds={[...(listed ? [whatsNew(listed.repo)] : []), ...(repo === undefined ? [] : [openRepo(repo)])]}
        last={isUsed ? { name: 'Remove from project', onChoose: moving(leave(id)) } : undefined}
      />
    </Entry>
  );
}
