import { useEffect, useRef, useState } from 'react';

/**
 * Whether somebody is in what gets the ref. When they come or leave with a click, it stays as it was until that is over, so
 * nothing moves under it.
 */
export function useInUse<T extends HTMLElement>() {
  const place = useRef<T>(null);
  const [inUse, setInUse] = useState(false);
  useEffect(() => {
    const ending = new AbortController();
    const how = { signal: ending.signal, capture: true };
    let isPressed = false;
    // Only then the focus is where it goes, and the click has been heard
    const look = () =>
      setTimeout(() => {
        if (!isPressed) setInUse(place.current?.contains(document.activeElement) === true);
      });
    const press = (is: boolean) => () => {
      isPressed = is;
      look();
    };
    document.addEventListener('pointerdown', press(true), how);
    document.addEventListener('pointerup', press(false), how);
    document.addEventListener('pointercancel', press(false), how);
    document.addEventListener('focusin', look, how);
    document.addEventListener('focusout', look, how);
    return () => ending.abort();
  }, []);
  return { place, inUse };
}
