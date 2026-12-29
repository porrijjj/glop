/** Brings what somebody has to see in a list onto the screen. */
import type { Virtualizer } from '@tanstack/react-virtual';
import { use, useLayoutEffect, useRef, useState } from 'react';
import { RoomContext } from '#page/pieces/room.tsx';
import type { Rows } from './rows.ts';

/** Where something is in a list: a line under a heading, or without one the heading itself. */
export interface Spot {
  under: string;
  at?: number;
}

export type Virtual = Virtualizer<HTMLElement, Element>;

interface Going {
  spot: Spot | null;
  rows: Rows;
  virtual: Virtual;
  /** Whether all that a row holds has arrived. */
  isHere: (index: number) => boolean;
  box: { readonly current: HTMLElement | null };
}

/** Brings its row to the middle of the screen, unless it is there already, and then what is marked in it. Once for each. */
export function useGoTo({ spot, rows, virtual, isHere, box }: Going) {
  const room = use(RoomContext);
  const seen = useRef<Spot>(null);
  const [reached, setReached] = useState<Spot>();
  const ended = useRef<Spot>(null);
  useLayoutEffect(() => {
    if (!spot) seen.current = null; // so it can be asked for again
    const index = room && spot && spot !== seen.current ? rows.indexOf(spot.under, spot.at) : null;
    if (index === null || !spot) return;
    seen.current = spot;
    const { start, end } = virtual.measurementsCache[index] ?? { start: 0, end: 0 };
    const top = virtual.scrollOffset ?? 0;
    const middle = (start + end) / 2;
    const onSettled = (isThere: boolean) => {
      if (isThere) setReached(spot);
    };
    if (middle < top || middle > top + (virtual.scrollRect?.height ?? 0)) {
      virtual.scrollToIndex(index, { align: 'center', onSettled });
    } else onSettled(true);
  }, [room, spot, rows, virtual]);

  // What it holds comes a moment later, and can be higher than the screen, such as a comment with many replies
  useLayoutEffect(() => {
    const index = room && reached && reached !== ended.current ? rows.indexOf(reached.under, reached.at) : null;
    if (index === null || !room || !reached || !isHere(index)) return;
    ended.current = reached;
    const marked = box.current?.querySelector(`[data-index="${index}"] [aria-current]`);
    if (marked) bringIn(marked, room);
  }, [room, reached, rows, isHere, box]);
}

/** Only when it isn't on the screen, and always with the start of what is higher than that. */
function bringIn(marked: Element, room: HTMLElement) {
  const { top, bottom, height } = marked.getBoundingClientRect();
  const around = room.getBoundingClientRect();
  const from = around.top + Number(getComputedStyle(marked).scrollMarginTop.replace('px', '')); // under a title that stays
  const middle = (top + bottom) / 2;
  const isHigh = height > around.bottom - from;
  if (isHigh || middle < from || middle > around.bottom) marked.scrollIntoView({ block: isHigh ? 'start' : 'center' });
}
