/** Buttons and menus that belong to one thing. */
import { useRef, type ReactNode } from 'react';
import { Button, type ButtonProps } from './button.tsx';

export const Joined = ({ children }: { children: ReactNode }) => <span className="joined">{children}</span>;

interface Props {
  /** The menu. */
  children: ReactNode;
  /** What goes back to how it started. */
  what: string;
  /** Left out while nothing differs from how it started. */
  onReset?: (() => void) | undefined;
  room?: ButtonProps['room'];
}

/** A menu, and once something of its own differs from how it started, a button that puts it back. */
export function Resettable({ children, what, onReset, room }: Props) {
  const all = useRef<HTMLSpanElement>(null);
  const reset = () => {
    all.current?.querySelector('button')?.focus(); // since this button goes
    onReset?.();
  };
  return (
    <span ref={all} className="joined">
      {children}
      {onReset && <Button icon="reset" {...(room && { room })} label={`Reset ${what}`} onClick={reset} />}
    </span>
  );
}
