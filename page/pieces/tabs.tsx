/** One row of tabs, never more than one line. While there is more that way, an end fades and gets an arrow. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type RefObject } from 'react';
import { moveByHand } from './drag.ts';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

interface Tab {
  id: string;
  name: string;
  icon?: IconName;
  href: string;
}

interface Props {
  /** What the tabs are of. */
  label: string;
  tabs: readonly Tab[];
  /** The ID of the open one. */
  open: string | undefined;
}

export function Tabs({ label, tabs, open }: Props) {
  const row = useRef<HTMLElement>(null);
  const at = tabs.findIndex(({ id }) => id === open);
  const { more, look } = useEnds(row, at);
  useEffect(() => (row.current ? moveByHand(row.current) : undefined), []);
  return (
    <div className="flex-none border-b border-line px-side">
      <div className="relative">
        <nav
          ref={row}
          aria-label={label}
          onScroll={look}
          className={`fades no-scroll-bar clear-of-fades -mx-1 -mb-hair overflow-x-auto overflow-y-hidden text-2 select-none ${more.before ? 'fades-before' : ''} ${more.after ? 'fades-after' : ''}`}
        >
          <div className="flex h-control-3 w-max gap-2">
            {tabs.map(({ id, name, icon, href }, i) => (
              <a
                key={id}
                href={href}
                draggable={false}
                aria-current={i === at ? 'page' : undefined}
                onFocus={intoView}
                className="ring-inside relative flex flex-none items-center gap-2 px-1 font-2 whitespace-nowrap text-soft after:absolute after:inset-x-1 after:bottom-0 after:h-thick hover:text-ink aria-[current]:text-ink aria-[current]:after:bg-current"
              >
                {icon !== undefined && <Icon name={icon} flush={i === 0} />}
                {name}
              </a>
            ))}
          </div>
        </nav>
        {more.before && <Arrow side="left" row={row} />}
        {more.after && <Arrow side="right" row={row} />}
      </div>
    </div>
  );
}

function Arrow({ side, row }: { side: 'left' | 'right'; row: RefObject<HTMLElement | null> }) {
  const move = () => {
    const way = side === 'left' ? -1 : 1;
    row.current?.scrollBy({ left: way * row.current.clientWidth * 0.6, behavior: 'smooth' });
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Scroll tabs ${side}`}
      onClick={move}
      className={`absolute top-1 flex h-control-2 w-control-1 cursor-pointer items-center justify-center rounded-2 text-2 hover:bg-sunk ${side === 'left' ? '-left-2' : '-right-2'}`}
    >
      <Icon name={side} />
    </button>
  );
}

const isMore = ({ scrollLeft, scrollWidth, clientWidth }: HTMLElement) => ({
  before: scrollLeft > 1,
  after: scrollLeft < scrollWidth - clientWidth - 1,
});

/** At which ends the row goes on, with the tab at this place in view. */
function useEnds(row: RefObject<HTMLElement | null>, at: number) {
  const [more, setMore] = useState({ before: false, after: false });
  const look = useCallback(() => {
    if (!row.current) return;
    const now = isMore(row.current);
    setMore((was) => (was.before === now.before && was.after === now.after ? was : now));
  }, [row]);
  // The open tab comes into view when another opens or the row gets a new width. Otherwise it stays where you put it
  useLayoutEffect(() => {
    const { current } = row;
    const sizes = new ResizeObserver((all) => {
      if (current && all.some(({ target }) => target === current)) reveal(current, at);
      look();
    });
    for (const one of [current, current?.firstElementChild]) if (one) sizes.observe(one);
    return () => sizes.disconnect();
  }, [row, at, look]);
  return { more, look };
}

function reveal(row: HTMLElement, at: number) {
  const tab = row.firstElementChild?.children[at]?.getBoundingClientRect();
  if (!tab) return;
  const { left, right } = row.getBoundingClientRect();
  const fade = Number(getComputedStyle(row).scrollPaddingInlineStart.replace('px', ''));
  const { before, after } = isMore(row);
  if (tab.left < left + (before ? fade : 0) || tab.right > right - (after ? fade : 0)) {
    row.scrollLeft += (tab.left + tab.right - left - right) / 2;
  }
}

/** One reached with the keyboard comes clear of both ends. After a click it is in view already. */
function intoView({ currentTarget: tab }: FocusEvent<HTMLElement>) {
  if (tab.matches(':focus-visible')) tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
