/** A button with its menu: a list to choose from, by mouse or with the arrows, letters, Home and End. */
import { useId, useRef, useState, type ReactNode, type ToggleEvent } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { narrow, one, type Choice, type MenuRow, type MenuRows } from './choices.ts';
import { Either } from './either.tsx';
import { Icon } from './icon.tsx';
import { Panel, useOpen } from './panel.tsx';
import { useGoing, type Does } from './press.tsx';
import { Search } from './search.tsx';
import { Dot } from './status.tsx';
import { giveBack, openBy, start, walk } from './walk.ts';

/** With more rows than this to choose from, a menu starts with a search field, whichever menu it is. */
const MANY = 10;

interface Props extends Pick<ButtonProps, 'look' | 'icon' | 'children' | 'label' | 'arrow' | 'on' | 'off' | 'room'> {
  /** What the menu is about. */
  name: string;
  rows: MenuRows;
}

export function Menu({ name, rows, ...button }: Props) {
  const id = useId();
  const { open, ...toggles } = useOpen();
  const { isGoing, follow } = useGoing();
  return (
    <>
      <Button
        {...button}
        going={isGoing}
        opens={{ id, kind: 'menu', open }}
        onKeyDown={openBy('ArrowDown', 'ArrowUp')}
      />
      <List id={id} name={name} rows={rows} open={open} follow={follow} {...toggles} />
    </>
  );
}

interface ChooseProps {
  /** What one of these is, which it says while none is chosen. */
  name: string;
  options: readonly Choice[];
  picked: string | undefined;
  onPick: Does<[string]>;
  none?: { name: string; onPick: Does };
}

/** One of some, on a button that says which. It is always as wide as the longest it could say. */
export function Choose({ name, options, picked, onPick, none }: ChooseProps) {
  const says = options.find(({ id }) => id === picked)?.name ?? name;
  const names = options.map((option) => option.name);
  const all = none || picked === undefined ? [name, ...names] : names;
  return (
    <Menu arrow name={name} rows={one({ options, picked, onPick, ...(none && { none }) })}>
      <span className="sr-only">{says === name ? '' : `${name}: `}</span>
      <span className="flex-1 text-left">
        <span className="block truncate">{says}</span>
        {all.map((other) => (
          <span key={other} aria-hidden className="invisible block h-0 overflow-hidden whitespace-nowrap">
            {other}
          </span>
        ))}
      </span>
    </Menu>
  );
}

interface ListProps extends Pick<Props, 'name' | 'rows'> {
  id: string;
  open: boolean;
  beside?: boolean;
  /** Hears of what somebody chose. */
  follow: ReturnType<typeof useGoing>['follow'];
  onBeforeToggle: (event: ToggleEvent<HTMLElement>) => void;
  onToggle: (event: ToggleEvent<HTMLElement>) => void;
}

function List({
  id,
  name,
  rows: { kind, turn, first, rows },
  open,
  beside = false,
  follow,
  onBeforeToggle,
  onToggle,
}: ListProps) {
  const [words, setWords] = useState('');
  const isLong = rows.filter(({ heads }) => heads !== true).length > MANY;
  const left = narrow(rows, words);
  const hasIcons = rows.some(({ icon }) => icon !== undefined);

  const toggle = (event: ToggleEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return; // it was a menu inside it
    onToggle(event);
    if (event.newState === 'open') start(event.currentTarget);
    else {
      setWords('');
      giveBack(event.currentTarget);
    }
  };

  return (
    <Panel
      id={id}
      label={name}
      kind="menu"
      place={beside ? 'hangs-beside' : 'hangs'}
      open={open}
      onBeforeToggle={(event) => event.target === event.currentTarget && onBeforeToggle(event)}
      onToggle={toggle}
      onKeyDown={walk}
    >
      <Top turn={turn} isLong={isLong} words={words} onChange={setWords} />
      {first && <Row row={first} kind={kind} follow={follow} isOut={words.trim() !== ''} />}
      {first && words.trim() === '' && <hr className="my-1 border-line" />}
      {rows.map((row) => (
        <Row key={row.id} row={row} kind={kind} hasIcons={hasIcons} follow={follow} isOut={!left.has(row.id)} />
      ))}
      {left.size === 0 && <p className="px-2 py-1 text-soft">No matches</p>}
    </Panel>
  );
}

interface TopProps extends Pick<FinderProps, 'words' | 'onChange'> {
  turn: MenuRows['turn'];
  isLong: boolean;
}

/** What stays above the rows of a menu, if anything does. */
function Top({ turn, isLong, words, onChange }: TopProps) {
  const search = isLong ? <Search label="Search" value={words} onChange={onChange} /> : null;
  if (!turn && !isLong) return null;
  return (
    <Head>
      <div className="flex flex-1 flex-col gap-1">
        {turn && <Either wide {...turn} />}
        {search}
      </div>
    </Head>
  );
}

interface FinderProps {
  words: string;
  onChange: (words: string) => void;
  /** Beside the field. */
  children?: ReactNode;
}

/** What stays at the top of a panel. */
const Head = ({ children }: { children: ReactNode }) => (
  <div className="sticky -top-1 z-above -mx-1 -mt-1 mb-1 flex gap-1 border-b border-line bg-raised p-1">{children}</div>
);

/** The search there. */
export const Finder = ({ words, onChange, children }: FinderProps) => (
  <Head>
    <div className="flex-1">
      <Search label="Search" value={words} onChange={onChange} />
    </div>
    {children}
  </Head>
);

const roles = { plain: 'menuitem', deeds: 'menuitem', one: 'menuitemradio', several: 'menuitemcheckbox' };

/** A row that a search leaves out still counts for the width, so typing never changes that. */
const OUT = 'invisible h-0 overflow-hidden';

interface RowProps extends Pick<ListProps, 'follow'> {
  row: MenuRow;
  kind: MenuRows['kind'];
  /** Whether others in the menu have an icon, so the names of all start at the same line. */
  hasIcons?: boolean;
  isOut: boolean;
}

function Row({ row, kind, hasIcons = false, follow, isOut }: RowProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const { open, ...toggles } = useOpen();
  const choose = () => {
    if (kind === 'one' || kind === 'deeds') button.current?.closest<HTMLElement>('[popover]')?.hidePopover();
    follow(row.onChoose?.());
  };
  const { opens } = row;
  return (
    <>
      <button
        ref={button}
        type="button"
        role={roles[kind]}
        tabIndex={-1}
        aria-checked={kind === 'plain' || kind === 'deeds' ? undefined : (row.on ?? false)}
        {...(opens
          ? { 'aria-haspopup': 'menu', popoverTarget: id, onKeyDown: openBy('ArrowRight') }
          : { onClick: choose })}
        className={`flex w-full cursor-pointer items-center gap-2 rounded-2 text-left whitespace-nowrap outline-none hover:bg-sunk focus-visible:bg-sunk ${row.under === true ? 'pr-2 pl-6' : 'px-2'} ${open ? 'bg-sunk' : ''} ${isOut ? OUT : 'min-h-control-2'}`}
      >
        {kind === 'several' && <Box on={row.on ?? false} />}
        {kind === 'one' && <Tick on={row.on ?? false} />}
        {row.icon !== undefined && <Icon name={row.icon} className="text-soft" />}
        {row.icon === undefined && hasIcons && <span className="w-sign flex-none" />}
        <span className={`cut-short ${row.heads === true ? 'font-2' : ''}`}>
          {row.status && <Dot {...row.status} className="dot mr-2" />}
          {row.drawn ?? row.name}
        </span>
        {row.says !== undefined && (
          <span className="w-chosen flex-auto truncate pl-3 text-right text-soft">{row.says}</span>
        )}
        {row.sign !== undefined && <Icon name={row.sign} className="text-soft" />}
        {opens && <Icon name="right" className="text-soft" />}
      </button>
      {opens && <List id={id} name={row.name} rows={opens} open={open} follow={follow} beside {...toggles} />}
    </>
  );
}

const BOX = 'icon-2 sign tick-place';

/** Its place stays without it, so the words of all rows start at the same line. */
const Tick = ({ on }: { on: boolean }) => (
  <span className={`${BOX} text-blue-fill`}>{on && <Icon name="check" bold />}</span>
);

const Box = ({ on }: { on: boolean }) => (
  <span className={`${BOX} rounded-1 ${on ? 'bg-blue-fill text-over' : 'border border-soft'}`}>
    {on && <Icon name="check" size={1} bold />}
  </span>
);
