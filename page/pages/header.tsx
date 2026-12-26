/** The top of every page: who you are, the project, which page this is, and the others. */
import { useId, type MouseEvent } from 'react';
import { toAddress } from '#page/data/address.ts';
import type { Setup } from '#page/data/project.ts';
import { Button } from '#page/pieces/button.tsx';
import { Icon } from '#page/pieces/icon.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { UserMenu } from './user-menu.tsx';

type Page = Setup['pages'][number];

/** For a page that names no icon. */
const PLAIN = 'grid';

interface Props {
  project: string;
  /** Where its name leads. */
  home: string;
  pages: readonly Page[];
  page: Page | undefined;
}

export function Header({ project, home, pages, page }: Props) {
  return (
    <header className="flex-none px-side pt-3 pb-2 text-2 font-2">
      <div className="flex min-h-control-2 flex-wrap items-center gap-2">
        <UserMenu />
        <a href={home}>{project}</a>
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

/** They are links, so any of them can open beside this one. */
function PageMenu({ pages, page }: { pages: readonly Page[]; page: Page }) {
  const id = useId();
  const panel = useOpen();
  return (
    <span className="-mx-hair">
      <Button look="plain" icon={page.icon ?? PLAIN} opens={{ id, kind: 'dialog', open: panel.open }}>
        {page.name}
        <span className="sr-only">, choose another page</span>
        <Icon name="down" size={1} className="text-soft" />
      </Button>
      <Panel id={id} label="Pages" kind="dialog" {...panel}>
        <nav aria-label="Pages" className="font-2">
          {pages.map((one) => (
            <a
              key={one.id}
              href={toAddress({ page: one.id })}
              aria-current={one === page ? 'page' : undefined}
              onClick={close}
              className="flex min-h-control-2 items-center gap-2 rounded-2 px-2 hover:bg-sunk aria-[current]:bg-blue-wash aria-[current]:text-blue"
            >
              <Icon name={one.icon ?? PLAIN} />
              {one.name}
            </a>
          ))}
        </nav>
      </Panel>
    </span>
  );
}

const close = ({ currentTarget }: MouseEvent<HTMLElement>) =>
  currentTarget.closest<HTMLElement>('[popover]')?.hidePopover();
