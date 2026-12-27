/** An extension that the open project needs and that isn't on this computer. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import { useDoing, type InLibrary, type Installed } from '#page/data/settings.ts';
import { SkeletonBox, Skeleton } from '#page/pieces/skeleton.tsx';
import { WebLink } from '#page/pieces/web-link.tsx';
import { ExtensionRow } from './extension-row.tsx';
import {
  deedOf,
  type Moved,
  openRepo,
  type SetNotes,
  telling,
  usedBy,
  useMoving,
  whatsNew,
} from './extension-rows.tsx';

interface Props {
  one: Installed;
  /** The same in a library. Only such a one has a button, since the address in a project can be from anybody. */
  listed: InLibrary | undefined;
  /** Whether every library says what it lists. Until then nobody knows that none has it. */
  isSure: boolean;
  /** Whether they are still being read. */
  isReading: boolean;
  project: ProjectId | undefined;
  moved: Moved;
  setNotes: SetNotes;
}

const ofNobody = (id: string) => `Not in a trusted library. To install it anyway, run glopper install ${id}.`;

export function MissingRow({ one, listed, isSure, isReading, project, moved, setNotes }: Props) {
  const { id, isUsed } = one;
  const { row, moving } = useMoving(id, moved);
  const { install, leave, running, failure } = useDoing(project);
  const repo = one.repo ?? listed?.repo;
  const address = one.repo ?? one.from;
  const link =
    listed || address === undefined ? undefined : <WebLink href={address}>{address.replace('https://', '')}</WebLink>;
  return (
    <ExtensionRow
      ref={row}
      name={listed?.name ?? one.name}
      says={listed?.about}
      facts={[listed?.by, link, usedBy(one)]}
      problems={listed || !isSure ? [] : [one.problems[0] ?? ofNobody(id)]}
      failures={[failure]}
      running={running}
      isBusy={running !== undefined}
      deeds={
        listed
          ? [{ ...deedOf.install, look: 'main', onChoose: moving(install(listed.library, id, telling(id, setNotes))) }]
          : []
      }
      instead={isReading && <ButtonComing />}
      links={[...(listed ? [whatsNew(listed.repo)] : []), ...(repo === undefined ? [] : [openRepo(repo)])]}
      last={isUsed ? { ...deedOf.leave, onChoose: moving(leave(id)) } : undefined}
    />
  );
}

const ButtonComing = () => (
  <Skeleton>
    <SkeletonBox size="h-control-2 w-share" />
  </Skeleton>
);
