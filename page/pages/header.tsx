/** The top of every page: who you are, the project, which page this is, and the others. */
import { toAddress } from '#page/data/address.ts';
import { useProject, type Setup } from '#page/data/project.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { HeaderMenu } from './header-menu.tsx';
import { PlaceRow } from './place-row.tsx';
import { ProjectMenu } from './projects.tsx';
import { UserMenu } from './user-menu.tsx';

type Page = Setup['pages'][number];

/** For a page that names no icon. */
const PLAIN = 'grid';

interface Props {
  project: string;
  /** Where it leads in the list of projects. */
  home: string;
  pages: readonly Page[];
  page: Page | undefined;
}

export function Header({ project, home, pages, page }: Props) {
  const { id } = useProject();
  return (
    <header className="flex-none px-side pt-3 pb-2 text-2 font-2">
      <div className="flex min-h-control-2 flex-wrap items-center gap-2">
        <UserMenu />
        <HeaderMenu name={project} does="choose another project" label="Projects">
          <ProjectMenu open={{ id, href: home }} />
        </HeaderMenu>
        {page && (
          <span aria-hidden className="font-1 text-soft">
            /
          </span>
        )}
        {page && (pages.length > 1 ? <PageMenu pages={pages} page={page} /> : <OnlyPage page={page} />)}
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
  <HeaderMenu name={page.name} icon={page.icon ?? PLAIN} does="choose another page" label="Pages">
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
