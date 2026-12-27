/** The top of every page: who you are, the project, which page this is, and the others. */
import type { ProjectId } from '#calls/shapes/ids.ts';
import type { User } from '#calls/shapes/records.ts';
import { toAddress } from '#page/data/address.ts';
import type { Setup } from '#page/data/project.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { HeaderEnd } from './header-end.tsx';
import { HeaderMenu } from './header-menu.tsx';
import { PlaceRow } from './place-row.tsx';
import { ProjectMenu } from './projects.tsx';
import { UserMenu } from './user-menu.tsx';

type Page = Setup['pages'][number];

/** For a page that names no icon. */
const PLAIN = 'grid';
const PROJECTS = 'Projects';

interface Props {
  you: User;
  /** The one that is open, and where it leads in the list of projects. Nothing after this without one. */
  project?: { id: ProjectId; name: string; home: string };
  pages?: readonly Page[];
  page?: Page | undefined;
}

const NONE: readonly Page[] = [];

export function Header({ you, project, pages = NONE, page }: Props) {
  return (
    <header className="window-bar flex-none pt-3 pb-2 text-2 font-2">
      <div className="flex min-h-control-2 flex-wrap items-center gap-2">
        <UserMenu you={you} project={project?.id} />
        <HeaderMenu
          name={project?.name ?? PROJECTS}
          does={project ? 'switch project' : 'select a project'}
          label={PROJECTS}
        >
          <ProjectMenu open={project && { id: project.id, href: project.home }} />
        </HeaderMenu>
        {page && (
          <span aria-hidden className="font-1 text-soft">
            /
          </span>
        )}
        {page && (pages.length > 1 ? <PageMenu pages={pages} page={page} /> : <OnlyPage page={page} />)}
        <HeaderEnd project={project?.id} />
      </div>
    </header>
  );
}

function OnlyPage({ page }: { page: Page }) {
  return (
    <span className="flex items-center gap-2 px-2 py-1 whitespace-nowrap">
      <Icon name={page.icon ?? PLAIN} />
      {page.name}
    </span>
  );
}

const PageMenu = ({ pages, page }: { pages: readonly Page[]; page: Page }) => (
  <HeaderMenu name={page.name} icon={page.icon ?? PLAIN} does="switch page" label="Pages">
    {pages.map((one) => (
      <PlaceRow
        key={one.id}
        name={one.name}
        icon={one.icon ?? PLAIN}
        href={toAddress({ page: one.id })}
        isOpen={one === page}
      />
    ))}
  </HeaderMenu>
);
