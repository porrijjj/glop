/** Brings what somebody has to see in a list onto the screen. */
import { elementScroll, type Virtualizer } from '@tanstack/react-virtual';
import { use, useEffect, useLayoutEffect, useRef } from 'react';
import { RoomContext } from '#page/pieces/room.tsx';
import type { Rows } from './rows.ts';

/** Where something is in a list: a line under a heading, or without one the heading itself. */
export interface Spot {
  under: string;
  at?: number;
}

export type Virtual = Virtualizer<HTMLElement, Element>;

interface Going {
  spot: Spot | 'top' | null;
  rows: Rows;
  virtual: Virtual;
  /** Whether all that a row holds has arrived. */
  isHere: (index: number) => boolean;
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

/** Hears of it before anything else does. Gives how to stop that. */
export function onAct(does: () => void): () => void {
  for (const act of ACTS) addEventListener(act, does, { capture: true, passive: true });
  return () => {
    for (const act of ACTS) removeEventListener(act, does, { capture: true });
  };
}

/**
 * Brings what is marked in its row to the middle of the screen, unless it is there already. How high all above it is only
 * shows once that is drawn, and it can come later, so this stays with it until somebody does something.
 */
export function useGoTo({ spot, rows, virtual, isHere, box }: Going) {
  const room = use(RoomContext);
  const next = useRef<Spot | 'top'>(null);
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
    if (to === 'top') {
      next.current = null;
      room.scrollTo({ top: 0 });
      tell(virtual, room);
      return;
    }
    const index = rows.indexOf(to.under, to.at);
    if (index === null) return;
    const row = list.querySelector(`[data-index="${index}"]`);
    if (!row) {
      const start = (at: number) => virtual.measurementsCache[at]?.start ?? 0;
      room.scrollTo({ top: topOf(room, list) + start(index) - start(0) - room.clientHeight / 2 });
    } else if (isHere(index)) {
      bringIn(row.querySelector('[aria-current]') ?? row, room);
    } else return;
    tell(virtual, room);
  });
  useLayoutEffect(() => {
    if (room) note(room);
  });
}

/** The browser says it only later, and until then a row that gets another height would move everything back. */
function tell(virtual: Virtual, room: HTMLElement) {
  virtual.scrollOffset = room.scrollTop;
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
