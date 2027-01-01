import type { KeyboardEventHandler, MouseEvent, ReactNode } from 'react';
import type { Face as Shown } from '#calls/shapes/records.ts';
import { looks, ON, SMALL } from './button-looks.ts';
import { Face } from './face.tsx';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { Turning } from './loading.tsx';
import { Press, type Does } from './press.tsx';

const rooms = {
  usual: 'px-3 py-1',
  main: 'px-3 py-1',
  danger: 'px-3 py-1',
  plain: 'px-2 py-1',
  chip: 'py-1 pr-1 pl-3',
  inside: '',
  small: 'px-2',
  bare: 'px-1',
  link: '',
};
/** Where there is little room, it has less beside its words, and then the least a button can have. */
const tighter = { tight: 'px-2 py-1', tightest: 'px-1 py-1' };
/** One that ends in an arrow has less room after it. */
const ARROW = 'py-1 pr-2 pl-3';
/** Those that are as high as a line of words. */
const LOW: ReadonlySet<keyof typeof looks> = new Set(['inside', 'small', 'bare']);
/** One whose menu is open looks as if you still pointed at it. */
const OPEN = 'bg-sunk';

export interface ButtonProps {
  look?: keyof typeof looks;
  icon?: IconName;
  /** What it leads to goes on, which a ring in the place of its icon says. It can still be pressed. */
  turning?: boolean;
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
  onClick?: Does<[MouseEvent<HTMLButtonElement>]>;
  /** What it does is on its way, also when something else than a press began it. */
  going?: boolean;
  /** What it opens, and whether that is open now. */
  opens?: { id: string; kind: 'menu' | 'dialog'; open: boolean };
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
  /** Whether it gets the focus when the popup it is in opens. */
  first?: boolean;
}

export function Button({
  look = 'usual',
  icon,
  turning = false,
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
  going = false,
  first = false,
}: ButtonProps) {
  const alone = children === undefined;
  const inside = room ? tighter[room] : arrow && !LOW.has(look) ? ARROW : rooms[look];
  const square = LOW.has(look) ? 'w-control-1' : 'w-control-2';
  const isOn = LOW.has(look) ? SMALL.on : ON;
  return (
    <Press
      title={label}
      aria-label={alone ? label : undefined}
      aria-pressed={on}
      aria-haspopup={opens?.kind}
      popoverTarget={going ? undefined : opens?.id}
      disabled={off}
      data-first={first || undefined}
      onClick={onClick}
      going={going}
      onKeyDown={onKeyDown}
      className={`inline-flex max-w-full cursor-pointer items-center justify-center gap-2 font-2 disabled:pointer-events-none disabled:opacity-off ${on === true ? isOn : looks[look]} ${alone && !arrow && room !== 'tightest' ? square : inside} ${opens?.open === true ? OPEN : ''}`}
    >
      {turning ? <Turning /> : icon !== undefined && <Icon name={icon} />}
      {face && <Face face={face} alone />}
      {children}
      {arrow && <Icon name="down" size={1} className="text-soft" />}
    </Press>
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
