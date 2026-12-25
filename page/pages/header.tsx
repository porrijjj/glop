/** The top of every page: the project, which page this is, and the others. */
import { useId, useRef, useState } from 'react';
import { Icon } from '#page/pieces/icon.tsx';
import type { Setup } from '#page/data/project.ts';
import { toAddress } from '#page/data/address.ts';

type Page = Setup['pages'][number];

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
      <Icon name={page.icon ?? 'grid'} />
      {page.name}
    </span>
  );
}

function PageMenu({ pages, page }: { pages: readonly Page[]; page: Page }) {
  const menu = useId();
  const button = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget={menu}
        aria-label={`${page.name}, choose another page`}
        className={`flex cursor-pointer items-center gap-2 rounded-2 px-2 py-1 whitespace-nowrap hover:bg-sunk ${open ? 'bg-sunk' : ''}`}
      >
        <Icon name={page.icon ?? 'grid'} />
        {page.name}
        <Icon name="down" size={1} className="text-soft" />
      </button>
      <nav
        ref={nav}
        id={menu}
        popover="auto"
        aria-label="Pages"
        onToggle={({ newState }) => setOpen(newState === 'open')}
        className="hangs min-w-menu rounded-3 border border-line bg-raised p-1 text-2 font-2 text-ink shadow-2"
      >
        {pages.map(({ id, name, icon }) => (
          <a
            key={id}
            href={toAddress({ page: id })}
            aria-current={id === page.id ? 'page' : undefined}
            onClick={() => nav.current?.hidePopover()}
            onBlur={({ relatedTarget: next }) => {
              if (next && next !== button.current && nav.current?.contains(next) === false) nav.current?.hidePopover();
            }}
            className="flex min-h-control-2 items-center gap-2 rounded-2 px-2 hover:bg-sunk aria-[current]:bg-blue-wash aria-[current]:text-blue"
          >
            <Icon name={icon ?? 'grid'} />
            {name}
          </a>
        ))}
      </nav>
    </>
  );
}
