import type { KeyboardEventHandler, ReactNode } from 'react';
import { Icon } from './icon.tsx';

/** `main` is the one thing to do here, `plain` has no edge, and `link` stands among words. */
const looks = {
  usual: 'min-h-control-2 rounded-2 border border-line bg-raised text-2 hover:bg-sunk',
  main: 'min-h-control-2 rounded-2 border border-transparent bg-blue-wash text-2 text-blue hover:bg-point-on',
  plain: 'min-h-control-2 rounded-2 border border-transparent text-2 hover:bg-sunk',
  link: 'min-h-control-1 text-1 text-blue hover:underline',
};
const rooms = { usual: 'px-3 py-1', main: 'px-3 py-1', plain: 'px-2 py-1', link: '' };
/** One that ends in an arrow has less room after it. */
const ARROW = 'py-1 pr-2 pl-3';
/** One that is on is blue, whatever look it has. */
const ON = 'min-h-control-2 rounded-2 border border-transparent bg-blue-wash text-2 text-blue';
/** One whose menu is open looks as if you still pointed at it. */
const OPEN = 'bg-sunk';

export interface ButtonProps {
  look?: keyof typeof looks;
  icon?: string;
  /** Its words. Without any it is a square with only its icon, and `label` says what it does. */
  children?: ReactNode;
  /** What it does, for when its words don't say it all. */
  label?: string;
  /** It ends in an arrow, since its menu says what is chosen. */
  arrow?: boolean;
  /** Whether what it turns on and off is on. */
  on?: boolean;
  off?: boolean;
  onClick?: () => void;
  /** What it opens, and whether that is open now. */
  opens?: { id: string; kind: 'menu' | 'dialog'; open: boolean };
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
}

export function Button({
  look = 'usual',
  icon,
  children,
  label,
  arrow = false,
  on,
  off = false,
  opens,
  onClick,
  onKeyDown,
}: ButtonProps) {
  const alone = children === undefined;
  const room = arrow ? ARROW : rooms[look];
  return (
    <button
      type="button"
      title={label}
      aria-label={alone ? label : undefined}
      aria-pressed={on}
      aria-haspopup={opens?.kind}
      popoverTarget={opens?.id}
      disabled={off}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`inline-flex max-w-full cursor-pointer items-center justify-center gap-2 font-2 disabled:pointer-events-none disabled:opacity-off ${on === true ? ON : looks[look]} ${alone ? 'w-control-2' : room} ${opens?.open === true ? OPEN : ''}`}
    >
      {icon !== undefined && <Icon name={icon} />}
      {children}
      {arrow && <Icon name="down" size={1} className="text-soft" />}
    </button>
  );
}
