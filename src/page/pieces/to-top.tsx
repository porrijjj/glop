/**
 * The button that goes back to the top of whatever somebody scrolls down. Everything that scrolls has it by itself. It
 * stands there until that is at its top again. Home does the same, so the keyboard doesn't stop at it.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { looks } from './button-looks.ts';
import { Icon } from './icon.tsx';
import { goesByItself, goUp, placeFor, spotIn, whileScrolled, type Spot } from './to-top.ts';

export function ToTop() {
  const button = useRef<HTMLButtonElement>(null);
  const { scroller, spot, isShown } = useSpot(button);
  useHome(scroller);
  return (
    <button
      ref={button}
      type="button"
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()} // the focus stays where it was
      onWheel={({ deltaY }) => scroller.current?.scrollBy({ top: deltaY })}
      onClick={() => scroller.current && goUp(scroller.current)}
      style={{ ['--middle' as string]: `${spot.middle}px`, ['--below' as string]: `${spot.below}px` }}
      className={`to-top inline-flex cursor-pointer items-center gap-2 px-3 py-1 font-2 text-ink shadow-2 ${looks.usual} ${isShown ? '' : 'to-top-away'}`}
    >
      <Icon name="top" />
      Scroll to top
    </button>
  );
}

type Held<Kind> = RefObject<Kind | null>;

/** What it is for, where it stands, and whether it is there. Once it isn't, it fades where it was. */
function useSpot(button: Held<HTMLElement>) {
  const scroller = useRef<HTMLElement>(null);
  const [spot, setSpot] = useState<Spot>({ middle: 0, below: 0 });
  const [isShown, setShown] = useState(false);
  useEffect(() => {
    const look = () => {
      const { current } = button;
      if (!current) return;
      const place = placeFor(current) ?? null;
      if (place !== scroller.current) {
        sizes.disconnect();
        if (place) sizes.observe(place); // which also hears when it is gone
      }
      scroller.current = place;
      const found = place && spotIn(place, current);
      setShown(found !== null);
      if (found) setSpot((was) => (was.middle === found.middle && was.below === found.below ? was : found));
    };
    const sizes = new ResizeObserver(look);
    const stop = whileScrolled(look);
    window.addEventListener('resize', look);
    look();
    return () => {
      stop();
      sizes.disconnect();
      window.removeEventListener('resize', look);
    };
  }, [button]);
  return { scroller, spot, isShown };
}

/** After the wheel the focus is often in nothing that scrolls, and then Home is for what scrolled last. */
function useHome(scroller: Held<HTMLElement>) {
  useEffect(() => {
    const home = (event: KeyboardEvent) => {
      const { key, ctrlKey, altKey, metaKey, shiftKey } = event;
      if (key !== 'Home' || event.defaultPrevented || ctrlKey || altKey || metaKey || shiftKey) return;
      if (!scroller.current || goesByItself(document.activeElement)) return;
      event.preventDefault();
      goUp(scroller.current);
    };
    document.addEventListener('keydown', home);
    return () => document.removeEventListener('keydown', home);
  }, [scroller]);
}
