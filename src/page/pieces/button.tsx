import type { KeyboardEventHandler, ReactNode } from 'react';
import type { Face as Shown } from '#calls/shapes/records.ts';
import { Face } from './face.tsx';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

/** `main` is the one thing to do here, `plain` has no edge, `chip` is part of a filter that is on, and `link` and `inside` stand among words. */
const looks = {
  usual: 'min-h-control-2 rounded-2 border border-line bg-raised text-2 hover:bg-sunk',
  main: 'min-h-control-2 rounded-2 border border-transparent bg-blue-wash text-2 text-blue hover:bg-point-on',
  plain: 'min-h-control-2 rounded-2 border border-transparent text-2 hover:bg-sunk',
  chip: 'min-h-control-2 rounded-2 border border-transparent text-2 hover:bg-deep',
  inside: '-my-1 ml-1 min-h-control-1 rounded-2 text-2 text-ink hover:bg-sunk',
  link: 'min-h-control-1 text-1 text-blue hover:underline',
};
const rooms = {
  usual: 'px-3 py-1',
  main: 'px-3 py-1',
  plain: 'px-2 py-1',
  chip: 'py-1 pr-1 pl-3',
  inside: '',
  link: '',
};
/** Where there is little room, it has less beside its words, and then the least a button can have. */
const tighter = { tight: 'px-2 py-1', tightest: 'px-1 py-1' };
/** One that ends in an arrow has less room after it. */
const ARROW = 'py-1 pr-2 pl-3';
/** One that is on is blue, whatever look it has. */
const ON = 'min-h-control-2 rounded-2 border border-transparent bg-blue-wash text-2 text-blue';
/** One whose menu is open looks as if you still pointed at it. */
const OPEN = 'bg-sunk';

export interface ButtonProps {
  look?: keyof typeof looks;
  icon?: IconName;
  /** The picture of a user, in the place of an icon. */
  face?: Shown;
  /** Its words. Without any it is a square with only its icon, and `label` says what it does. */
  children?: ReactNode;
  /** What it does, for when its words don't say it all. */
  label?: string;
  /** It ends in an arrow, since its menu says what is chosen. */
  arrow?: boolean;
  /** Whether what it turns on and off is on. */
  on?: boolean;
  off?: boolean;
  /** Where a row has little of it. */
  room?: keyof typeof tighter;
  onClick?: () => void;
  /** What it opens, and whether that is open now. */
  opens?: { id: string; kind: 'menu' | 'dialog'; open: boolean };
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
}

export function Button({
  look = 'usual',
  icon,
  face,
  children,
  label,
  arrow = false,
  on,
  off = false,
  room,
  opens,
  onClick,
  onKeyDown,
}: ButtonProps) {
  const alone = children === undefined;
  const inside = room ? tighter[room] : arrow ? ARROW : rooms[look];
  const square = look === 'inside' ? 'w-control-1' : 'w-control-2';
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
      className={`inline-flex max-w-full cursor-pointer items-center justify-center gap-2 font-2 disabled:pointer-events-none disabled:opacity-off ${on === true ? ON : looks[look]} ${alone && room !== 'tightest' ? square : inside} ${opens?.open === true ? OPEN : ''}`}
    >
      {icon !== undefined && <Icon name={icon} />}
      {face && <Face face={face} alone />}
      {children}
      {arrow && <Icon name="down" size={1} className="text-soft" />}
    </button>
  );
}

interface LinkProps {
  icon: IconName;
  label: string;
  href: string;
  /** It saves what is there, under the name it has in the address. */
  download?: boolean;
}

/** A plain one that opens something beside Glopper, or downloads it. */
export const ButtonLink = ({ icon, label, href, download = false }: LinkProps) => (
  <a
    href={href}
    {...(download ? { download } : { target: '_blank', rel: 'noreferrer' })}
    title={label}
    aria-label={label}
    className={`inline-flex w-control-2 items-center justify-center font-2 ${looks.plain}`}
  >
    <Icon name={icon} />
  </a>
);
