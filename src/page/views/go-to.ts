/** Brings what somebody has to see in a list onto the screen. */
import { elementScroll, type Virtualizer } from '@tanstack/react-virtual';
import { use, useEffect, useLayoutEffect, useRef } from 'react';
import type { LineAt } from '#page/data/lines.ts';
import { InSectionContext, RoomContext } from '#page/pieces/room.tsx';
import { linesOf, type Rows } from './rows.ts';

/** Where something is in a list: a line under a heading, or without one the heading itself. */
export interface Spot {
  under: string;
  at?: number;
  /** What the line is called, so nothing goes to another one that stands there now. */
  key?: string;
}

export type Virtual = Virtualizer<HTMLElement, Element>;

interface Going {
  spot: Spot | null;
  /** The filters, search and order of the list. After another one it starts at the top, unless something has to be seen. */
  order: string | undefined;
  rows: Rows;
  virtual: Virtual;
  lineAt: LineAt;
  box: { readonly current: HTMLElement | null };
}

/** Where the page itself has put what scrolls. Anywhere else, somebody has scrolled it. */
const own = new WeakMap<Element, { top: number; height: number }>();
const note = (room: Element) => own.set(room, { top: room.scrollTop, height: room.scrollHeight });

/** How a list scrolls when a row above the screen gets another height. */
export function scrollItself(offset: number, options: Parameters<typeof elementScroll>[1], virtual: Virtual): void {
  elementScroll(offset, options, virtual);
  if (virtual.scrollElement) note(virtual.scrollElement);
}

/** Whatever somebody does with the page. */
const ACTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/** Hears of it before anything else does. Gives how to stop that. Whoever closes a menu is still doing what they chose there. */
export function onAct(does: () => void): () => void {
  const act = ({ type }: Event) => {
    const isInMenu = type !== 'wheel' && document.querySelector('[popover="auto"]:popover-open') !== null;
    if (!isInMenu) does();
  };
  const stop = new AbortController();
  for (const one of ACTS) addEventListener(one, act, { capture: true, passive: true, signal: stop.signal });
  return () => stop.abort();
}

type There = Pick<Going, 'rows' | 'virtual' | 'lineAt'> & { room: HTMLElement; list: HTMLElement };

/** The row that holds this line, once all in it is here. */
const drawnWith = (key: string, { rows, virtual, lineAt }: Pick<There, 'rows' | 'virtual' | 'lineAt'>) =>
  virtual.getVirtualItems().find(({ index }) => {
    const lines = index < rows.count ? linesOf(rows.row(index), lineAt) : [];
    return !lines.includes(undefined) && lines.some((line) => line?.key === key);
  })?.index;

/** As close as it can, since what stands there may not be drawn or here yet. */
function goTo(to: Spot | 'top', { rows, virtual, lineAt, room, list }: There) {
  if (to === 'top') virtual.scrollToOffset(0); // by itself the list could still make up for rows of the order before
  else {
    // Lines that came above it have moved it since
    const found = to.key === undefined ? undefined : drawnWith(to.key, { rows, virtual, lineAt });
    const index = found ?? rows.indexOf(to.under, to.at);
    if (index === null) return;
    const row = list.querySelector(`[data-index="${index}"]`);
    if (!row) {
      const start = (at: number) => virtual.measurementsCache[at]?.start ?? 0;
      room.scrollTo({ top: topOf(room, list) + start(index) - start(0) - room.clientHeight / 2 });
    } else if (index === found || to.key === undefined) bringIn(row.querySelector('[aria-current]') ?? row, room);
    else return;
  }
  // The browser says it only later, and until then a row that gets another height would move everything back
  virtual.scrollOffset = room.scrollTop;
}

/**
 * Brings what is marked in its row to the middle of the screen, unless it is there already. How high all above it is only
 * shows once that is drawn, and it can come later, so this stays with it until somebody does something. Each new order of
 * the list starts at the top, but not in a section, where what scrolls is the page around it.
 */
export function useGoTo({ spot, order, rows, virtual, lineAt, box }: Going) {
  const room = use(RoomContext);
  const isInSection = use(InSectionContext);
  const next = useRef<Spot | 'top'>(null);
  const last = useRef(order);
  useLayoutEffect(() => {
    if (last.current !== undefined && last.current !== order && !isInSection) next.current = 'top';
    last.current = order;
  }, [order, isInSection]);
  useLayoutEffect(() => {
    next.current = spot ?? next.current;
  }, [spot]);
  useEffect(() => {
    const leave = () => {
      next.current = null;
    };
    // Such as by a search of the browser. With another height it can be that the end of the page has come closer
    const scrolled = () => {
      const was = room && own.get(room);
      if (was && room.scrollHeight === was.height && Math.abs(room.scrollTop - was.top) > 1) leave();
    };
    const stop = onAct(leave);
    // Before the list hears of it, which draws at once and would be brought back by that
    room?.addEventListener('scroll', scrolled, { capture: true, passive: true });
    return () => {
      stop();
      room?.removeEventListener('scroll', scrolled, { capture: true });
    };
  }, [room]);
  // Each time something is drawn, since anything above it can have got another height
  useLayoutEffect(() => {
    const { current: to } = next;
    const { current: list } = box;
    if (to === null || !room || !list) return;
    if (to === 'top') next.current = null;
    goTo(to, { rows, virtual, lineAt, room, list });
  });
  useLayoutEffect(() => {
    if (room) note(room);
  });
}

/** How far down something is in what scrolls around it. */
export const topOf = (room: HTMLElement, box: HTMLElement) =>
  box.getBoundingClientRect().top - room.getBoundingClientRect().top + room.scrollTop;

/** Only when it isn't on the screen, and always with the start of what is higher than that. */
function bringIn(marked: Element, room: HTMLElement) {
  const { top, bottom, height } = marked.getBoundingClientRect();
  const around = room.getBoundingClientRect();
  const from = around.top + Number(getComputedStyle(marked).scrollMarginTop.replace('px', '')); // under a title that stays
  const middle = (top + bottom) / 2;
  const isHigh = height > around.bottom - from;
  if (isHigh || middle < from || middle > around.bottom) marked.scrollIntoView({ block: isHigh ? 'start' : 'center' });
}
