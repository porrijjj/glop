/** Gives one part of the page the whole screen, and takes that back. */
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

const listen = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};

/** Without `box` the page is shorter for that time and may scroll. Whatever it is in goes back to where it was. */
export function useFullScreen(box: Element | null) {
  const hasScreen = useSyncExternalStore(listen, () => box !== null && document.fullscreenElement === box);
  const places = useRef<(readonly [Element, number])[]>([]);
  useLayoutEffect(() => {
    if (!hasScreen) for (const [one, top] of places.current.splice(0)) one.scrollTop = top;
  }, [hasScreen]);
  const fill = () => {
    places.current = [];
    for (let one = box?.parentElement; one; one = one.parentElement) places.current.push([one, one.scrollTop]);
    return box?.requestFullscreen();
  };
  const turn = () => void (hasScreen ? document.exitFullscreen() : fill());
  return { hasScreen, turn };
}
