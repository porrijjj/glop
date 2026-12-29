/** What the page says about all of itself, at the bottom in the middle. `toasts.ts` is how something says it. */
import { useId, useLayoutEffect, useState } from 'react';
import { Button } from './button.tsx';
import { Icon } from './icon.tsx';
import { ToTop } from './to-top.tsx';
import { hideToast, takePlace, type ToastWords, useIsLast, useToasts } from './toasts.ts';

export const Toast = ({ title, about, says, onClose }: ToastWords) => (
  <div className="flex max-w-full gap-2 rounded-3 border border-line bg-raised px-4 py-2 text-2 text-ink shadow-2">
    <Icon name="warning" className="mt-hair text-amber" />
    <div className="min-w-0 wrap-anywhere">
      <p className="font-2">{title}</p>
      {about && (
        <p className="truncate">
          <a href={about.href} onClick={about.onClick} className="text-blue underline">
            {about.name}
          </a>
        </p>
      )}
      {says !== undefined && <p className="text-soft">{says}</p>}
    </div>
    {onClose && (
      <span className="-mr-2 ml-1 flex-none text-soft">
        <Button look="bare" icon="close" label="Close" onClick={onClose} />
      </span>
    )}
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

function close({ id, onClose }: { id: string } & ToastWords) {
  hideToast(id);
  onClose?.();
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
          <Toast {...toast} onClose={toast.onClose && (() => close(toast))} />
        </li>
      ))}
    </ul>
  );
}

/** How much of the page they cover. There is always one place for them, so the next one goes on from here. */
let covered = 0;

/** What scrolls can go on by as much as they cover, so nothing is ever only under them. */
function makeRoom(stack: HTMLElement | null) {
  if (!stack) return () => {};
  const sizes = new ResizeObserver(() => {
    if (stack.offsetHeight === covered) return; // since a new value makes the browser work out how all of the page looks
    covered = stack.offsetHeight;
    document.documentElement.style.setProperty('--covered', `${covered}px`);
  });
  sizes.observe(stack);
  return () => sizes.disconnect();
}
