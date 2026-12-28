import { useEffect, useRef } from 'react';

/**
 * Gives a button back the focus when what it turns on and off has changed and nothing else has the focus since, such as
 * after Close in a side bar. `isThere` is whether the button is. The button is the first in what gets the ref, and without
 * one that has the focus itself.
 */
export function useRefocus<T extends HTMLElement>(on: boolean | string, isThere = true) {
  const around = useRef<T>(null);
  const was = useRef(on);
  useEffect(() => {
    if (was.current === on || !isThere) return;
    was.current = on;
    if (document.activeElement === document.body)
      (around.current?.querySelector('button') ?? around.current)?.focus({ preventScroll: true });
  }, [on, isThere]);
  return around;
}

/** The ref of what goes away while it can have the focus. What `find` gives gets it then. */
export const handsFocusTo =
  (find: (around: HTMLElement) => HTMLElement | null | undefined) => (around: HTMLElement | null) => () => {
    if (around?.contains(document.activeElement) === true) find(around)?.focus();
  };

/** Gives a box the focus once you opened it here, behind its words, and not when the page comes back with what you had written. */
export function useEntered() {
  const pressed = useRef(false);
  const there = useRef<HTMLTextAreaElement>(null);
  return {
    press: () => {
      pressed.current = true;
      there.current?.focus(); // for when it is open already
    },
    enter: (box: HTMLTextAreaElement | null) => {
      there.current = box;
      if (!box) return; // the one that goes when it opens somewhere else
      if (pressed.current) {
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
      }
      pressed.current = false;
    },
  };
}
