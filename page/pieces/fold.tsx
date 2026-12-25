/** The arrow of anything that opens and closes and stays that way. */
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { Icon } from './icon.tsx';

/** This one, with everything under it, or everything in the view. */
export type Folds = 'this' | 'under' | 'all';

const ALT = /Mac|iP/u.test(navigator.userAgent) ? 'Option' : 'Alt';

interface Props {
  /** What it opens, said where nothing stands beside the arrow. */
  name: string;
  open: boolean;
  onFold: (open: boolean, which: Folds) => void;
  /** What stands beside the arrow as part of the button, for a heading that has no record to open. */
  children?: ReactNode;
  /** It is the name of a row that reacts as a whole, so a click anywhere on it opens and closes it. */
  row?: boolean;
  className?: string;
}

const whichOf = ({ altKey, shiftKey }: { altKey: boolean; shiftKey: boolean }): Folds => {
  if (!altKey) return 'this';
  return shiftKey ? 'all' : 'under';
};

const ROW = 'finding-fold covers text-left';

/** Or the words on the way would be selected. */
const hold = (event: MouseEvent) => {
  if (event.shiftKey) event.preventDefault();
};

export function Fold({ name, open, onFold, children, row = false, className = '' }: Props) {
  const does = open ? 'close' : 'open';
  const press = (event: KeyboardEvent) => {
    if (!event.altKey || (event.key !== 'Enter' && event.code !== 'Space')) return;
    event.preventDefault(); // a browser presses no button while Alt is down
    onFold(!open, whichOf(event));
  };
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={children === undefined ? name : undefined}
      title={`${ALT}+click to ${does} all under this\nShift+${ALT}+click to ${does} all in this view`}
      onMouseDown={hold}
      onKeyDown={press}
      onClick={(event) => onFold(!open, whichOf(event))}
      className={`cursor-pointer rounded-2 ${row ? ROW : `flex flex-none items-center hover:bg-point ${children === undefined ? '' : 'min-h-control-2 gap-2 pr-2'}`} ${className}`}
    >
      <span className={row ? 'finding-arrow' : 'flex w-arrow justify-center'}>
        <Icon name="right" size={1} className={`turns text-soft ${open ? 'turned' : ''}`} />
      </span>
      {children}
    </button>
  );
}
