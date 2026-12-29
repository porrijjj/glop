/** Going back to the top of whatever somebody scrolls, and when the button for it is of use. `ToTop` draws that. */

import { giveRoom } from './end-room.ts';

/** Where the button stands: in the middle of what scrolls, and this far above the bottom of the window. */
export interface Spot {
  readonly middle: number;
  readonly below: number;
}

/** What scrolls without it: a menu, and what somebody writes in. */
const WITHOUT = '[popover], textarea, [contenteditable]';
const KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);
/** How long after the wheel or a key something still scrolls because of it. */
const BECAUSE = 500;
/** How long the way up takes, however far it is. */
const UP = 200;

/** When somebody last did something that scrolls, and until when that is what scrolls. */
let moved = Number.NEGATIVE_INFINITY;
let until = Number.NEGATIVE_INFINITY;
/** What the mouse went down on, which for a scroll bar is what it belongs to. */
let held: EventTarget | null = null;

const canScroll = (one: Element) => /auto|scroll/u.test(getComputedStyle(one).overflowY);

const isOnFile = (one: Element) => one.closest('.file-room') !== null && one.closest('.side-bar') === null;

/** What was looked at once, with all around it, so pointing at something costs next to nothing. */
const looked = new WeakSet<Element>();

/** Whatever this can scroll gets its room at the end. The wheel knows how far it goes before anybody hears of it. */
function makeRoom(from: EventTarget | null): void {
  for (let one = from instanceof Element ? from : null; one && !looked.has(one); one = one.parentElement) {
    looked.add(one);
    if (canScroll(one) && one.closest(WITHOUT) === null && !isOnFile(one)) giveRoom(one);
  }
}

const moves = () => {
  moved = performance.now();
  until = moved + BECAUSE;
};

const keyed = ({ key, target }: KeyboardEvent) => {
  if (!KEYS.has(key)) return;
  makeRoom(target); // the focus can be where the mouse never was
  moves();
};

/** Hears what somebody scrolls themselves, wherever it is in the page. Gives back how to stop. */
export function whileScrolled(tell: (scroller: HTMLElement) => void): () => void {
  const stop = new AbortController();
  const everywhere = { capture: true, passive: true, signal: stop.signal };
  document.addEventListener('wheel', moves, everywhere);
  document.addEventListener('touchmove', moves, everywhere);
  document.addEventListener('keydown', keyed, everywhere);
  document.addEventListener('pointerover', ({ target }) => makeRoom(target), everywhere);
  document.addEventListener('pointerdown', ({ target }) => (held = target), everywhere);
  document.addEventListener(
    'scroll',
    ({ target }) => {
      if (!(target instanceof HTMLElement) || target.closest(WITHOUT) !== null) return;
      const now = performance.now();
      if (target !== held && now > until) return;
      until = now + BECAUSE; // it goes on by itself for a while
      tell(target);
    },
    everywhere,
  );
  return () => stop.abort();
}

/** None at its top, and where the button would cover an open file. */
export function spotFor(scroller: HTMLElement, button: HTMLElement): Spot | null {
  if (!scroller.isConnected || scroller.scrollTop <= 0) return null;
  const { left, bottom } = scroller.getBoundingClientRect();
  const from = Math.max(left, 0);
  const to = Math.min(left + scroller.clientWidth, innerWidth);
  const spot = { middle: (from + to) / 2, below: Math.max(innerHeight - bottom, 0) };
  const { offsetHeight: height } = button;
  const covers = [height, 2 * height].some((above) =>
    document.elementsFromPoint(spot.middle, innerHeight - spot.below - above).some(isOnFile),
  );
  return covers ? null : spot;
}

/** From far down it starts one screen away, so nothing between has to be drawn. The wheel takes over at once. */
export function goUp(scroller: HTMLElement): void {
  const from = Math.min(scroller.scrollTop, scroller.clientHeight);
  const start = performance.now();
  until = start;
  const step = (now: number) => {
    if (moved > start) return;
    const left = Math.max(1 - (now - start) / UP, 0);
    scroller.scrollTop = from * left ** 3;
    if (left > 0) requestAnimationFrame(step);
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) scroller.scrollTop = 0;
  else step(start);
}

/** The browser does it itself while the focus is in something that scrolls. */
export const goesByItself = (from: Element | null): boolean => {
  for (let one = from; one && one !== document.body; one = one.parentElement)
    if (
      one.matches(`input, select, video, audio, ${WITHOUT}`) ||
      (one.scrollHeight > one.clientHeight && canScroll(one))
    )
      return true;
  return false;
};
