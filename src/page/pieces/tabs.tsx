/** One row of tabs, never more than one line. While there is more that way, an end fades and gets an arrow. */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { moveByHand } from './drag.ts';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { fillOf, type Tone } from './tone.ts';

interface Tab {
  id: string;
  name: string;
  icon?: IconName;
  /** Left out while there is nothing to see in it. */
  href?: string;
  /** Says more when you point at it. */
  title?: string;
  /** A line stands before it, since from here on they are about something else. */
  apart?: boolean;
  /** Only for a stage: the color of the line under it. */
  tone?: Tone;
}

const APART =
  'ml-5 before:absolute before:inset-y-3 before:-left-4 before:border-l before:border-line before:content-[""]';

/** Every stage has a line of its own, so the open one shows by what is behind its name. */
const looks = {
  usual: {
    row: '-mx-1 text-2',
    tabs: 'gap-2',
    tab: 'gap-2 px-1 after:absolute after:inset-x-1 after:bottom-0 after:h-thick aria-[current]:after:bg-current',
  },
  stages: { row: 'text-2', tabs: 'gap-1', tab: 'rounded-t-2 px-2 aria-[current]:bg-sunk' },
};

interface Props {
  /** What the tabs are of. */
  label: string;
  tabs: readonly Tab[];
  /** The ID of the open one. */
  open: string | undefined;
  look?: keyof typeof looks;
  /** A fact about all of them, which stays in their row. */
  about?: ReactNode;
  /** What stays at the right end of the row, and moves under the tabs when both no longer fit. */
  end?: ReactNode;
}

export function Tabs({ label, tabs, open, look: kind = 'usual', about, end }: Props) {
  const its = looks[kind];
  const row = useRef<HTMLElement>(null);
  const at = tabs.findIndex(({ id }) => id === open);
  const { more, look } = useEnds(row, at);
  useEffect(() => (row.current ? moveByHand(row.current) : undefined), []);
  return (
    <div className="flex flex-none flex-wrap gap-x-3 border-b border-line px-side">
      <div className={`relative max-w-full ${end === undefined ? 'flex-1' : 'flex-auto'}`}>
        <nav
          ref={row}
          aria-label={label}
          onScroll={look}
          className={`fades no-scroll-bar clear-of-fades -mb-hair overflow-x-auto overflow-y-hidden select-none ${its.row} ${more.before ? 'fades-before' : ''} ${more.after ? 'fades-after' : ''}`}
        >
          <div className={`flex h-control-3 w-max ${its.tabs}`}>
            {tabs.map(({ id, name, icon, href, title, apart = false, tone }, i) => (
              <a
                key={id}
                href={href}
                title={title}
                draggable={false}
                {...(href === undefined && { role: 'link', 'aria-disabled': true })}
                aria-current={i === at ? (tone ? 'step' : 'page') : undefined}
                onFocus={intoView}
                className={`ring-inside relative flex flex-none items-center font-2 whitespace-nowrap ${href === undefined ? 'cursor-default text-dimmed' : 'text-soft hover:text-ink aria-[current]:text-ink'} ${apart ? APART : ''} ${its.tab}`}
              >
                {icon !== undefined && <Icon name={icon} flush={i === 0} />}
                {name}
                {tone && (
                  <span aria-hidden className={`absolute inset-x-0 bottom-0 h-strip bg-current ${fillOf(tone)}`} />
                )}
              </a>
            ))}
          </div>
        </nav>
        {more.before && <Arrow side="left" row={row} />}
        {more.after && <Arrow side="right" row={row} />}
      </div>
      {about !== undefined && <div className="flex max-w-full min-w-0 items-center text-2 text-soft">{about}</div>}
      {end !== undefined && (
        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1">{end}</div>
      )}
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
      className={`absolute top-1 flex h-control-2 w-control-1 cursor-pointer items-center justify-center rounded-2 text-2 hover:lit ${side === 'left' ? '-left-2' : '-right-2'}`}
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
