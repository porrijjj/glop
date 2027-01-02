/** The frame of what lies over the whole window: how it opens, what closes it, and that whatever is under it waits. */
import { useEffectEvent, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Toasts } from './toast.tsx';

interface Props {
  role?: 'alertdialog';
  /** The ID of its title. */
  title: string;
  /** The ID of what it says under that. */
  says?: string | undefined;
  /** The class that says how large it is, and what else to say of that. */
  size: string;
  /** Only its buttons close it, since Escape means something else in it. */
  keepsEscape?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function OverPage({ role, title, says, size, keepsEscape = false, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const focus = useRef<Element>(null); // while it is hidden
  const close = useEffectEvent(onClose);
  useLayoutEffect(() => {
    const { current } = dialog;
    const closed = () => current?.open === false && close(); // by the browser itself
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
      role={role}
      aria-labelledby={title}
      aria-describedby={says}
      onKeyDown={(event) => {
        if (!isToClose(event)) return;
        event.preventDefault();
        if (!keepsEscape) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={({ target, currentTarget }) => target === currentTarget && onClose()}
      className={`over-page flex-col overflow-hidden bg-page text-ink shadow-2 backdrop:bg-veil open:flex ${size}`}
    >
      {children}
      <Toasts />
    </dialog>
  );
}

/** An open menu and the whole screen take Escape first, and so does whatever is open inside and says so. */
const isToClose = ({ key, defaultPrevented, nativeEvent }: KeyboardEvent) =>
  key === 'Escape' &&
  !defaultPrevented &&
  !nativeEvent.isComposing &&
  !document.fullscreenElement &&
  !document.querySelector(':popover-open');
