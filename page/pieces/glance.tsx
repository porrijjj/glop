/** The card of a record, beside any name that leads to it. It only shows, and a click on the name opens the record. */
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const WAIT = 400;

interface Looking {
  id: string;
  on: HTMLElement;
}

const nameAt = ({ target }: Event) => (target instanceof Element ? target.closest<HTMLElement>('[data-glance]') : null);

/** What somebody has pointed at for a moment, until they move on or do something else. */
function useLooking() {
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
      const on = nameAt(event);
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
  }, []);
  return [looking, setLooking] as const;
}

/** It stands once on the page, and `draw` gives the card of any record. */
export function Glance({ draw }: { draw: (record: string) => ReactNode }) {
  const [looking, setLooking] = useLooking();
  return (
    looking && (
      <Beside on={looking.on} onClose={() => setLooking(undefined)}>
        {draw(looking.id)}
      </Beside>
    )
  );
}

function Beside({ on, onClose, children }: { on: HTMLElement; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => box.current?.showPopover({ source: on }), [on]);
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
