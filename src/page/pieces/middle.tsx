/** What stands alone, in the middle of all the room there is. */
import type { ReactNode } from 'react';
import { Says } from './says.tsx';

interface Props {
  /** It has the whole window, so it leaves the row at the top free where the app has its buttons. */
  whole?: boolean;
  children: ReactNode;
}

/**
 * Its top stays where it was first when what is in it grows or shrinks, and is worked out again only when the room changes.
 * What is higher than the room starts at the top and scrolls.
 */
export function Middle({ whole = false, children }: Props) {
  return (
    <div ref={place} className="relative flex min-h-0 flex-1 flex-col">
      {whole && <div className="window-row flex-none" />}
      <div className="keeps-place ends-clear from-middle min-h-0 flex-1 overflow-auto px-side ends-5">
        <div className="mx-auto max-w-words">{children}</div>
      </div>
    </div>
  );
}

/** One sentence in place of all that would be there. Another one has a middle of its own. */
export const SaysInMiddle = ({ says, whole = false }: { says: string; whole?: boolean }) => (
  <Middle key={says} whole={whole}>
    <Says>{says}</Says>
  </Middle>
);

function place(all: HTMLElement | null) {
  const room = all?.lastElementChild;
  const box = room?.firstElementChild;
  if (!all || !(room instanceof HTMLElement) || !(box instanceof HTMLElement)) return () => {};
  const measure = () => {
    const top = Math.floor((all.offsetHeight - box.offsetHeight) / 2) - room.offsetTop;
    room.style.setProperty('--top', `${top}px`);
  };
  const sizes = new ResizeObserver(measure);
  // With its edges, or a scroll bar would count as another room
  sizes.observe(all, { box: 'border-box' });
  measure();
  return () => sizes.disconnect();
}
