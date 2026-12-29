/** An emoji, about as high as the line it is on, wherever it stands. */
import { createContext, useId, type ReactNode } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { Panel, useOpen } from './panel.tsx';
import { useGoing, type Does } from './press.tsx';
import { start } from './walk.ts';

export const Emoji = ({ children, size = 2 }: { children: string; size?: 2 | 3 }) => (
  <span className={`emoji ${size === 2 ? 'icon-2' : 'icon-3'}`}>{children}</span>
);

/** Draws all there are, and says which one somebody chose. */
export type DrawPicker = (onPick: (emoji: string) => void) => ReactNode;

/** Draws them for what somebody writes. Without it a box has no button for them. */
export const InTextContext = createContext<DrawPicker | undefined>(undefined);

interface Props extends Pick<ButtonProps, 'look' | 'icon' | 'children' | 'label' | 'off'> {
  picker: DrawPicker;
  onPick: Does<[string]>;
  /** At the right end of a row, it opens to the left. */
  atEnd?: boolean;
}

/** A button that opens all emoji. Choosing one closes them. */
export function EmojiButton({ picker, onPick, atEnd = false, ...button }: Props) {
  const id = useId();
  const { open, onToggle, onBeforeToggle } = useOpen();
  const { isGoing, follow } = useGoing();
  return (
    <>
      <Button {...button} going={isGoing} opens={{ id, kind: 'dialog', open }} />
      <Panel
        id={id}
        label="Emoji"
        kind="dialog"
        place={atEnd ? 'hangs-end' : 'hangs'}
        open={open}
        // The menu of the skin tones in it tells both of these too
        onBeforeToggle={(event) => event.target === event.currentTarget && onBeforeToggle(event)}
        onToggle={(event) => {
          if (event.target !== event.currentTarget) return;
          onToggle(event);
          if (event.newState === 'open') start(event.currentTarget);
        }}
      >
        {picker((emoji) => {
          document.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.hidePopover();
          follow(onPick(emoji));
        })}
      </Panel>
    </>
  );
}
