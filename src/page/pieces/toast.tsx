/** What the page says about all of itself, at the bottom in the middle. `toasts.ts` is how something says it. */
import { useId, useLayoutEffect, useState } from 'react';
import { Icon } from './icon.tsx';
import { ToTop } from './to-top.tsx';
import { takePlace, type ToastWords, useIsLast, useToasts } from './toasts.ts';

export const Toast = ({ title, says }: ToastWords) => (
  <div className="flex max-w-full gap-2 rounded-3 border border-line bg-raised px-4 py-2 text-2 text-ink shadow-2">
    <Icon name="warning" className="mt-hair text-amber" />
    <div className="wrap-anywhere">
      <p className="font-2">{title}</p>
      {says !== undefined && <p className="text-soft">{says}</p>}
    </div>
  </div>
);

/** Where they are drawn: once for the page, and once in the popup, since nothing outside of that can be over it. So is the button to the top. */
export function Toasts() {
  const place = useId();
  useLayoutEffect(() => takePlace(place), [place]);
  return (
    useIsLast(place) && (
      <>
        <ToTop />
        <Stack />
      </>
    )
  );
}

/** Each is read aloud when it comes, and takes the focus from nothing. */
function Stack() {
  const toasts = useToasts();
  // Those that somebody has seen and heard already, before a popup opened or closed
  const [before] = useState(toasts);
  const isKnown = toasts.length > 0 && toasts.every((one) => before.includes(one));
  return (
    <ul ref={makeRoom} aria-live={isKnown ? 'off' : 'polite'} className="toasts">
      {toasts.map((toast) => (
        <li
          key={toast.id}
          className={`toast ${toast.isLeaving ? 'toast-leaving' : before.includes(toast) ? '' : 'toast-coming'}`}
        >
          <Toast {...toast} />
        </li>
      ))}
    </ul>
  );
}

/** What scrolls can go on by as much as they cover, so nothing is ever only under them. */
function makeRoom(stack: HTMLElement | null) {
  if (!stack) return () => {};
  const page = document.documentElement.style;
  const sizes = new ResizeObserver(() => page.setProperty('--covered', `${stack.offsetHeight}px`));
  sizes.observe(stack);
  return () => {
    sizes.disconnect();
    page.removeProperty('--covered');
  };
}
