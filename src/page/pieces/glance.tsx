/** The card of a record, beside any name that leads to it, or a few names beside a number of pictures. It only shows, and a click on a name opens the record. */
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

const WAIT = 400;

/** What shows beside something that isn't one record. */
const own = new WeakMap<Element, ReactNode>();
/** Gives something that beside it, as its props. */
export const besideIt = (shows: ReactNode) => ({
  'data-glance': '',
  ref: (on: HTMLElement | null) => {
    if (on) own.set(on, shows);
  },
});

interface Looking {
  id: string;
  on: HTMLElement;
}

const nameAt = ({ target }: Event) => (target instanceof Element ? target.closest<HTMLElement>('[data-glance]') : null);

/** What somebody has pointed at in `place` for a moment, until they move on or do something else. */
function useLooking(place: RefObject<HTMLElement | null>) {
  const [looking, setLooking] = useState<Looking>();
  useEffect(() => {
    let now: HTMLElement | null = null;
    let soon = 0;
    const leave = () => {
      clearTimeout(soon);
      now = null;
      setLooking(undefined);
    };
    const come = (event: Event, can: boolean) => {
      const name = nameAt(event);
      const on = name?.closest('[data-glances]') === place.current ? name : null;
      if (on && on === now) return;
      leave();
      const id = on?.dataset['glance'];
      if (!on || id === undefined || !can) return;
      now = on;
      soon = window.setTimeout(() => on.isConnected && setLooking({ id, on }), WAIT);
    };
    const ended = new AbortController();
    const how = { capture: true, passive: true, signal: ended.signal };
    addEventListener('pointerover', (event) => come(event, event.pointerType !== 'touch'), how);
    addEventListener('focusin', (event) => come(event, nameAt(event)?.matches(':focus-visible') === true), how);
    for (const other of ['pointerdown', 'scroll', 'hashchange', 'popstate', 'blur'])
      addEventListener(other, leave, how);
    document.documentElement.addEventListener('pointerleave', leave, { signal: ended.signal });
    return () => {
      ended.abort();
      clearTimeout(soon);
    };
  }, [place]);
  return [looking, setLooking] as const;
}

/** It stands around the names, and `draw` gives the card of any record. The names in another one in there are only for that one. */
export function Glance({ draw, children }: { draw: (record: string) => ReactNode; children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null);
  const [looking, setLooking] = useLooking(place);
  return (
    <div ref={place} data-glances className="contents">
      {children}
      {looking && (
        <Beside on={looking.on} onClose={() => setLooking(undefined)}>
          {own.get(looking.on) ?? draw(looking.id)}
        </Beside>
      )}
    </div>
  );
}

function Beside({ on, onClose, children }: { on: HTMLElement; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const gone = useEffectEvent(onClose);
  useLayoutEffect(() => {
    // Not with the `source` of `showPopover`: an extension of the browser can put itself around that and lose it
    on.style.setProperty('anchor-name', '--glance');
    box.current?.showPopover();
    const seen = new IntersectionObserver((names) => names.at(-1)?.isIntersecting === false && gone());
    seen.observe(on);
    return () => {
      seen.disconnect();
      on.style.removeProperty('anchor-name');
    };
  }, [on]);
  // It goes before anything else that Escape closes
  const close = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  });
  useEffect(() => {
    addEventListener('keydown', close, { capture: true });
    return () => removeEventListener('keydown', close, { capture: true });
  }, []);
  return (
    <div ref={box} popover="manual" role="tooltip" inert className="glance">
      {children}
    </div>
  );
}
