/** Whatever opens from a button and lies over the page at it. Escape or a click beside it puts it away. */
import { useState, type KeyboardEventHandler, type ReactNode, type ToggleEvent } from 'react';

interface Props {
  id: string;
  label: string;
  kind: 'menu' | 'dialog';
  /** It opens from the row of another menu. */
  beside?: boolean;
  onToggle: (event: ToggleEvent<HTMLElement>) => void;
  /** It is there before the panel shows, and is told once it does. */
  onBeforeToggle: (event: ToggleEvent<HTMLElement>) => void;
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
  children: ReactNode;
}

export const Panel = ({ id, label, kind, beside = false, onToggle, onBeforeToggle, onKeyDown, children }: Props) => (
  // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- its role is `kind`
  <div
    id={id}
    popover="auto"
    role={kind}
    aria-label={label}
    onToggle={onToggle}
    onBeforeToggle={onBeforeToggle}
    onKeyDown={onKeyDown}
    className={`max-h-menu-tall overflow-auto rounded-3 border border-line bg-raised p-1 text-2 font-1 text-ink shadow-2 ${beside ? 'hangs-beside' : 'hangs'}`}
  >
    {children}
  </div>
);

/** What a panel holds is there only while it is open, since a page can have hundreds of them. */
export function useOpen() {
  const [open, setOpen] = useState(false);
  return {
    open,
    onBeforeToggle: ({ newState }: ToggleEvent<HTMLElement>) => {
      if (newState === 'open') setOpen(true);
    },
    // Not before it is gone, or the browser couldn't give the focus back to its button
    onToggle: ({ newState }: ToggleEvent<HTMLElement>) => setOpen(newState === 'open'),
  };
}
