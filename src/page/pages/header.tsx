/** The top of every page: who you are, the project, which page this is, and the others. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import type { User } from '#calls/shapes/records.ts';
import { Skeleton, SkeletonLine } from '#page/pieces/skeleton.tsx';
import { HeaderEnd } from './header-end.tsx';
import { HeaderMenu } from './header-menu.tsx';
import { Notifications } from './notifications.tsx';
import { type Page, PageMenu } from './page-menu.tsx';
import { ProjectMenu } from './projects.tsx';
import { UserMenu } from './user-menu.tsx';
import { Warnings } from './warnings.tsx';

const PROJECTS = 'Projects';

interface Props {
  you: User;
  /** The one that is open, and where it leads in the list of projects. Nothing after this without one. */
  project?: { id: ProjectId; name: string; home: string };
  pages?: readonly Page[];
  page?: Page | undefined;
  /** What is wrong in the project. */
  notices?: readonly string[];
  /** Its pages aren't known yet. */
  isComing?: boolean;
}

const NONE: readonly never[] = [];

export function Header({ you, project, pages = NONE, page, notices = NONE, isComing = false }: Props) {
  return (
    <header className="window-bar flex flex-none items-center gap-2 py-1 text-2 font-2">
      <UserMenu you={you} project={project?.id} />
      <HeaderMenu
        name={project?.name ?? PROJECTS}
        does={project ? 'switch project' : 'select a project'}
        label={PROJECTS}
      >
        <ProjectMenu open={project && { id: project.id, href: project.home }} />
      </HeaderMenu>
      {(isComing || page) && (
        <span aria-hidden className="font-1 text-soft">
          /
        </span>
      )}
      {isComing && (
        <span className="flex w-share px-2">
          <Skeleton silent>
            <SkeletonLine length="whole" />
          </Skeleton>
        </span>
      )}
      {page && (
        <span className="flex max-w-2/5 flex-none">
          <PageMenu pages={pages} page={page} />
        </span>
      )}
      <Notifications project={project?.id} />
      <Warnings inProject={notices} />
      <HeaderEnd project={project?.id} />
    </header>
  );
}
