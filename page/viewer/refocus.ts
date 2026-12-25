import { useEffect, useRef } from 'react';

/**
 * Gives a button back the focus when what it turns on and off has changed and nothing else has the focus since, such as
 * after Close in a side bar. `isThere` is whether the button is. The button is the first in what gets the ref.
 */
export function useRefocus<T extends HTMLElement>(on: boolean, isThere = true) {
  const around = useRef<T>(null);
  const was = useRef(on);
  useEffect(() => {
    if (was.current === on || !isThere) return;
    was.current = on;
    if (document.activeElement === document.body)
      around.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [on, isThere]);
  return around;
}
