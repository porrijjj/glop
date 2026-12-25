/** Records as rows, with a column for each property. The columns belong to the table, and every row stands in them. */
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Fold } from './fold.tsx';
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
}

interface TableProps {
  label: string;
  /** The first is the name. */
  columns: readonly Column[];
  /** The rows, in any boxes around them. */
  children: ReactNode;
}

const widthOf = ({ reads }: Column, i: number) => {
  if (i === 0) return 'var(--column-name)';
  return reads === true ? 'var(--column-text)' : 'var(--column)';
};

export const Table = ({ label, columns, children }: TableProps) => (
  <div
    role="table"
    aria-label={label}
    style={{ gridTemplateColumns: columns.map(widthOf).join(' ') }}
    className="table-columns text-2"
  >
    <div role="rowgroup" className="sticky top-0 z-over border-b border-line bg-page">
      <div role="row" className="items-center">
        {columns.map((column, i) => (
          <Head key={column.id} column={column} isFirst={i === 0} />
        ))}
      </div>
    </div>
    {children}
  </div>
);

function Head({ column: { name, sorted, onSort }, isFirst }: { column: Column; isFirst: boolean }) {
  return (
    <div
      role="columnheader"
      aria-sort={sorted}
      className={`flex min-h-row items-center pr-4 font-2 whitespace-nowrap last:pr-side ${isFirst ? 'sticky left-0 z-beside bg-page pl-side' : ''}`}
    >
      {onSort ? (
        <button
          type="button"
          title={sorted ? undefined : `Sort by ${name}`}
          onClick={onSort}
          className={`-mx-2 flex min-h-control-2 cursor-pointer items-center gap-1 rounded-2 px-2 hover:bg-sunk hover:text-ink ${sorted ? 'text-ink' : 'text-soft'}`}
        >
          {name}
          {sorted && <Icon name={sorted} size={1} />}
        </button>
      ) : (
        name
      )}
    </div>
  );
}

/** How far in its content starts, from the edge of the page. */
const inOf = (depth: number, hasArrow: boolean): CSSProperties & Record<'--in', string> => ({
  '--in': `calc(var(--spacing-side) + ${depth} * var(--spacing-5)${hasArrow ? ' + var(--spacing-5)' : ''})`,
});

type Arrow = Omit<ComponentProps<typeof Fold>, 'name' | 'children'>;

interface RowProps {
  name: string;
  href: string;
  /** How many it stands under. */
  depth: number;
  /** Its arrow, or none when nothing is under it. Left out in a table where nothing ever is. */
  fold?: Arrow | null;
  picture: ComponentProps<typeof RowPicture>;
  marks?: ComponentProps<typeof Marks>;
  /** How many are under it, for one that heads them. */
  count?: number;
  /** One for each column after the name, in their order. */
  cells: readonly { id: string; reads?: boolean; value: ReactNode }[];
}

/** A click anywhere on it opens its record. The name stays in view, so the row is lit in two pieces that look like one. */
export function TableRow({ name, href, depth, fold, picture, marks, count = 0, cells }: RowProps) {
  return (
    <div role="row" style={inOf(depth, fold !== undefined)} className="table-row border-b border-line">
      {fold && (
        <span className="row-arrow">
          <Fold {...fold} name={name} />
        </span>
      )}
      <div className="group contents">
        <a href={href} className="row-link group-hover:bg-point">
          <span className="sr-only">{name}</span>
        </a>
        <div role="rowheader" className="row-name py-2 pr-4 font-2">
          <a href={href} aria-hidden tabIndex={-1} className="row-lit group-hover:bg-point" />
          <span className="-my-1 self-center">
            <RowPicture {...picture} />
          </span>
          <span className="flex items-baseline">
            <span className="truncate">{name}</span>
            <Marks {...marks} />
          </span>
          {count > 0 && <span className="text-1 font-1 text-soft">{count}</span>}
        </div>
        {cells.map(({ id, reads = false, value }) => (
          <div
            key={id}
            role="cell"
            className={`lets-through py-2 pr-4 text-firm tabular-nums last:pr-side ${reads ? 'max-w-column' : 'whitespace-nowrap'}`}
          >
            {value}
          </div>
        ))}
      </div>
    </div>
  );
}

interface HeadingProps extends ComponentProps<typeof Fold> {
  depth: number;
  count: number;
}

/** A row for a value that is no record, so all of it is the button that opens and closes what is under it. */
export const TableHeading = ({ depth, count, children, ...fold }: HeadingProps) => (
  <div role="row" style={inOf(depth, false)} className="table-row border-b border-line font-2">
    <div role="rowheader" className="row-heading">
      <Fold {...fold}>
        {children}
        <span className="text-1 font-1 text-soft">{count}</span>
      </Fold>
    </div>
  </div>
);
