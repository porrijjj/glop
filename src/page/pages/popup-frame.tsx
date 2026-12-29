/** The frame of the popup, whatever is in it: how it opens, what closes it, and that the page behind it waits. */
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { closeLink } from '#page/data/address.ts';
import { Toasts } from '#page/pieces/toast.tsx';

interface Props {
  /** The ID of its title. */
  title: string;
  /** The class that says how large it is, and what else to say of that. */
  size: string;
  children: ReactNode;
}

export function PopupFrame({ title, size, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const focus = useRef<Element>(null); // while it is hidden
  useLayoutEffect(() => {
    const { current } = dialog;
    const closed = () => current?.open === false && closeLink(); // by the browser itself
    current?.addEventListener('close', closed);
    return () => {
      current?.removeEventListener('close', closed);
      focus.current = current?.contains(document.activeElement) === true ? document.activeElement : null;
      current?.close(); // which gives the focus back to what opened it
    };
  }, []);
  useLayoutEffect(() => {
    if (dialog.current?.open !== false) return;
    dialog.current.showModal(); // also when one more was under the one it closed
    if (focus.current instanceof HTMLElement && focus.current.isConnected) focus.current.focus({ preventScroll: true });
  });
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape and a click beside it close any popup
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onKeyDown={escape}
      onCancel={(event) => {
        event.preventDefault();
        closeLink();
      }}
      onClick={({ target, currentTarget }) => target === currentTarget && closeLink()}
      className={`over-page flex-col overflow-hidden rounded-3 bg-page text-ink shadow-2 backdrop:bg-veil open:flex ${size}`}
    >
      {children}
      <Toasts />
    </dialog>
  );
}

/** An open menu and the whole screen take Escape first, and so does whatever is open inside and says so. */
function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
  if (document.fullscreenElement || document.querySelector(':popover-open')) return;
  event.preventDefault();
  closeLink();
}
