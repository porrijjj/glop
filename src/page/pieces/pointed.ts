/** Says while somebody points at the card or the tile that something stands in, so it can come alive. */
import { useCallback, useRef, useSyncExternalStore, type RefObject } from 'react';

/** Passing over many of them wakes none. */
const MOMENT = 80;
/** How far the pointer may move in a click. */
const CLICK = 4;

/**
 * Whatever came between the start and the end of a click would leave each of them with half of it, so nothing comes then. A
 * drag is for what comes, so that comes at once. A finger only scrolls.
 */
function follow(around: HTMLElement, tell: (isPointed: boolean) => void): () => void {
  const left = new AbortController();
  let soon: ReturnType<typeof setTimeout> | undefined;
  let from: { x: number; y: number } | undefined;
  const forget = () => {
    clearTimeout(soon);
    from = undefined;
  };
  const wait = ({ buttons }: PointerEvent) => {
    forget();
    if (buttons > 0) return; // somebody drags something else over it
    soon = setTimeout(() => tell(true), MOMENT);
  };
  const leave = () => {
    forget();
    tell(false);
  };
  const press = ({ button, clientX: x, clientY: y, pointerType }: PointerEvent) => {
    if (pointerType === 'touch') return;
    forget();
    if (button === 0) from = { x, y };
  };
  const move = ({ clientX, clientY }: PointerEvent) => {
    if (from && Math.hypot(clientX - from.x, clientY - from.y) > CLICK) tell(true);
  };
  around.addEventListener('pointerenter', wait, left);
  around.addEventListener('pointerleave', leave, left);
  around.addEventListener('pointerdown', press, left);
  around.addEventListener('pointermove', move, left);
  around.addEventListener('pointerup', wait, left);
  return () => {
    forget();
    left.abort();
  };
}

/** The page is drawn at once with what this says, or a click could begin just before what comes is there. */
export function usePointed(of: RefObject<Element | null>): boolean {
  const isPointed = useRef(false);
  const hear = useCallback(
    (changed: () => void) => {
      const around = of.current?.closest<HTMLElement>('article, figure');
      if (!around) return () => null;
      return follow(around, (is) => {
        isPointed.current = is;
        changed();
      });
    },
    [of],
  );
  return useSyncExternalStore(hear, () => isPointed.current);
}
