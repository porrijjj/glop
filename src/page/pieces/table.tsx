/** Records as rows, with a column for each property. The columns belong to the table, and every row stands in them. */
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Fold } from './fold.tsx';
import { Words } from './heading.tsx';
import { Icon } from './icon.tsx';
import { Marks } from './record-name.tsx';
import { RowPicture } from './row.tsx';

export interface Column {
  id: string;
  name: string;
  /** It holds a longer text, which goes on in more lines. */
  reads?: boolean;
  /** How the rows are sorted by it now. */
  sorted?: 'ascending' | 'descending';
  /** Left out for one nobody sorts by. */
  onSort?: () => void;
  /** What takes the most room in it, which for the name is a `NameRoom`. It decides how wide the column is, so nothing moves whichever rows are drawn. */
  widest?: ReactNode;
}

interface TableProps {
  label: string;
  /** The first is the name. */
  columns: readonly Column[];
  /** How many rows it has besides its headings, also those that aren't drawn. */
  count: number;
  /** The rows, in any boxes around them. */
  children: ReactNode;
}

/** Every column but the name and the longer texts takes a share of what is left. Without one of those, the last takes it all. */
const widthOf = ({ reads }: Column, i: number, all: readonly Column[]) => {
  if (i === all.length - 1 && all.slice(1).every((column) => column.reads === true))
    return i === 0 ? 'var(--column-name-last)' : 'var(--column-text-last)';
  if (i === 0)
    return all.some((column) => column.reads === true) ? 'var(--column-name-beside-text)' : 'var(--column-name)';
  return reads === true ? 'var(--column-text)' : 'var(--column)';
};

/** All rows stand in the columns of the table, whatever boxes are between them and it. */
export const Table = ({ label, columns, count, children }: TableProps) => (
  <div
    role="table"
    aria-label={label}
    aria-rowcount={count + 1}
    style={{ gridTemplateColumns: columns.map(widthOf).join(' ') }}
    className="table-columns text-2"
  >
    <div role="rowgroup" className="sticky top-0 z-over border-b border-line bg-page">
      <div role="row" aria-rowindex={1} className="items-center">
        {columns.map((column, i) => (
          <Head key={column.id} column={column} isFirst={i === 0} />
        ))}
      </div>
    </div>
    <div role="rowgroup">{children}</div>
  </div>
);

function Head({ column: { name, sorted, onSort, widest }, isFirst }: { column: Column; isFirst: boolean }) {
  return (
    <div
      role="columnheader"
      aria-sort={sorted}
      className={`flex min-h-row flex-col justify-center pr-4 font-2 whitespace-nowrap last:pr-side ${isFirst ? 'sticky left-0 z-beside bg-page pl-side' : ''}`}
    >
      {onSort ? (
        <button
          type="button"
          title={sorted ? undefined : `Sort by ${name}`}
          onClick={onSort}
          className={`ring-inside -mx-2 flex min-h-control-2 cursor-pointer items-center gap-1 self-start rounded-2 px-2 hover:bg-sunk hover:text-ink ${sorted ? 'text-ink' : 'text-soft'}`}
        >
          {name}
          {sorted && <Icon name={sorted} size={1} />}
        </button>
      ) : (
        name
      )}
      {widest !== undefined && (
        <span inert className="cut-short invisible h-0 max-w-glance font-1">
          {widest}
        </span>
      )}
    </div>
  );
}

/** How far in its content starts, from the edge of the page. */
const inOf = (depth: number, hasArrow: boolean): CSSProperties & Record<'--in', string> => ({
  '--in': `calc(var(--spacing-side) + ${depth} * var(--spacing-5)${hasArrow ? ' + var(--spacing-5)' : ''})`,
});

interface NameRoomProps {
  name: string;
  depth: number;
  hasArrow: boolean;
  picture: ComponentProps<typeof RowPicture>;
}

/** What the name of a row takes, for the heading of its column. */
export const NameRoom = ({ name, depth, hasArrow, picture }: NameRoomProps) => (
  <span style={inOf(depth, hasArrow)} className="name-room font-2">
    <RowPicture {...picture} />
    <span className="truncate">{name}</span>
  </span>
);

type Arrow = Omit<ComponentProps<typeof Fold>, 'name' | 'children'>;

interface Placed {
  /** Which row of the table it is, from 0. */
  at: number;
  /** How many it stands under. */
  depth: number;
}

interface RowProps extends Placed {
  name: string;
  href: string;
  /** Its arrow, or none when nothing is under it. Left out in a table where nothing ever is. */
  fold?: Arrow | null;
  picture: ComponentProps<typeof RowPicture>;
  marks?: ComponentProps<typeof Marks>;
  /** How many are under it, for one that heads them. */
  count?: number;
  /** One for each column after the name, in their order. */
  cells: readonly { id: string; reads?: boolean; value: ReactNode }[];
}

const TO_ROW = 2; // from 1, and the first are the headings

/**
 * A click anywhere on it opens its record. The name stays in view, so the row is lit in two pieces that look like one: its
 * link, and one for the mouse alone that lies over the other cells.
 */
export function TableRow({ name, href, at, depth, fold, picture, marks, count = 0, cells }: RowProps) {
  return (
    <div
      role="row"
      aria-rowindex={at + TO_ROW}
      style={inOf(depth, fold !== undefined)}
      className="table-row border-b border-line"
    >
      <div role="rowheader" className="row-name py-2 pr-4 font-2">
        {fold && (
          <span className="row-arrow">
            <Fold {...fold} name={name} />
          </span>
        )}
        <a href={href} className="row-link">
          <span className="sr-only">{name}</span>
        </a>
        {picture.widest && (
          <span className="-my-1 flex-none self-start">
            <RowPicture {...picture} />
          </span>
        )}
        <span className="flex items-baseline">
          <span aria-hidden className="truncate">
            {name}
          </span>
          <Marks {...marks} />
        </span>
        {count > 0 && <span className="text-1 font-1 text-soft">{count}</span>}
      </div>
      {cells.map(({ id, reads = false, value }, i) => (
        <div
          key={id}
          role="cell"
          className={`row-cell py-2 text-firm tabular-nums ${reads ? 'row-reads pr-4 last:pr-side' : 'pr-2'}`}
        >
          {i === 0 && <a href={href} aria-hidden tabIndex={-1} className="row-rest" />}
          <span className={`lets-through ${reads ? '' : 'cut-short holds-ring block'}`}>{value}</span>
        </div>
      ))}
    </div>
  );
}

interface HeadingProps extends Placed, ComponentProps<typeof Fold> {
  count: number;
}

/** A row for a value that is no record, so all of it is the button that opens and closes what is under it. */
export const TableHeading = ({ at, depth, count, children, ...fold }: HeadingProps) => (
  <div
    role="row"
    aria-rowindex={at + TO_ROW}
    style={inOf(depth, false)}
    className="table-row border-b border-line font-2"
  >
    <div role="rowheader" className="row-heading">
      <Fold {...fold}>
        <Words name={fold.name} look={children} />
        <span className="ml-1 text-1 font-1 text-soft">{count}</span>
      </Fold>
    </div>
  </div>
);
