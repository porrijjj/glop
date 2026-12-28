/**
 * The button that goes back to the top of whatever somebody scrolls far down. Everything that scrolls has it by itself. It
 * stands there while somebody scrolls and shortly after. Home does the same, so the keyboard doesn't stop at it.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { looks } from './button-looks.ts';
import { Icon } from './icon.tsx';
import { goesByItself, goUp, spotFor, whileScrolled, type Spot } from './to-top.ts';

/** How long it stays once nothing scrolls any more. */
const STAYS = 1500;

export function ToTop() {
  const button = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const { spot, isShown, hide } = useSpot(button, scroller);
  useHome(scroller);
  return (
    <button
      ref={button}
      type="button"
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()} // the focus stays where it was
      onWheel={({ deltaY }) => scroller.current?.scrollBy({ top: deltaY })}
      onClick={() => {
        hide();
        if (scroller.current) goUp(scroller.current);
      }}
      style={{ ['--middle' as string]: `${spot.middle}px`, ['--below' as string]: `${spot.below}px` }}
      className={`to-top inline-flex cursor-pointer items-center gap-2 px-3 py-1 font-2 text-ink shadow-2 ${looks.usual} ${isShown ? '' : 'to-top-away'}`}
    >
      <Icon name="top" />
      Scroll to top
    </button>
  );
}

type Held<Kind> = RefObject<Kind | null>;

/** Where it stands, and whether it is there: it stays while somebody points at it. */
function useSpot(button: Held<HTMLElement>, scroller: Held<HTMLElement>) {
  const [spot, setSpot] = useState<Spot>({ middle: 0, below: 0 });
  const [isShown, setShown] = useState(false);
  const hide = () => setShown(false);
  useEffect(() => {
    let timer = 0;
    const leave = () => {
      if (button.current?.matches(':hover, :focus') === true) timer = window.setTimeout(leave, STAYS);
      else setShown(false);
    };
    const stop = whileScrolled((scrolled) => {
      clearTimeout(timer);
      scroller.current = scrolled;
      const found = button.current && spotFor(scrolled, button.current);
      setShown(found !== null);
      if (!found) return;
      setSpot((was) => (was.middle === found.middle && was.below === found.below ? was : found));
      timer = window.setTimeout(leave, STAYS);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [button, scroller]);
  useEffect(() => {
    const gone = () => setShown(false);
    window.addEventListener('hashchange', gone);
    window.addEventListener('resize', gone);
    return () => {
      window.removeEventListener('hashchange', gone);
      window.removeEventListener('resize', gone);
    };
  }, []);
  return { spot, isShown, hide };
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
