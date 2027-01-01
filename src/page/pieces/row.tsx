/** A record as a row of the list. What draws the list says that it is one. */
import type { ComponentProps, ReactNode } from 'react';
import type { Face as Shown } from '#calls/shapes/records.ts';
import { Face } from './face.tsx';
import { Fold } from './fold.tsx';
import { Icon } from './icon.tsx';
import { Words } from './heading.tsx';
import type { IconName } from './icons.ts';
import { Marks } from './record-name.tsx';
import { Status } from './status.tsx';

/** The widest picture of all rows of a view, which is how much room each of them keeps. */
type Widest = 'cover' | 'face' | 'icon' | null;

const widths = { cover: 'w-thumb', face: 'w-icon-4', icon: 'w-icon-2' };

interface PictureProps {
  widest: Widest;
  /** Its cover, small. */
  cover?: ReactNode;
  face?: Shown;
  /** What it is, for one that has neither. */
  type?: { name: string; icon: IconName };
}

/** What stands before the name in a row. Without anything its room stays empty. */
export function RowPicture({ widest, cover, face, type }: PictureProps) {
  if (!widest) return null;
  return (
    <span className={`flex h-icon-4 flex-none items-center justify-center text-soft ${widths[widest]}`}>
      {cover ?? (face ? <Face face={face} alone /> : type && <TypeSign type={type} />)}
    </span>
  );
}

const TypeSign = ({ type }: { type: { name: string; icon: IconName } }) => (
  <span title={type.name} className="above flex">
    <Icon name={type.icon} label={type.name} />
  </span>
);

interface Props {
  name: string;
  href: string;
  /** It is the one beside the list. */
  open: boolean;
  /** How many it stands under. */
  depth: number;
  /** Its arrow, or none when nothing is under it. Left out in a view where nothing ever is. */
  fold?: Omit<ComponentProps<typeof Fold>, 'name' | 'children'> | null;
  picture: PictureProps;
  marks?: ComponentProps<typeof Marks>;
  /** How many are under it, for one that heads them. */
  count?: number;
  status?: ComponentProps<typeof Status>;
  /** What the list is sorted by, which ends the second line. */
  value?: ReactNode;
}

export function ListRow({ name, href, open, depth, fold, picture, marks, count, status, value }: Props) {
  const hasSecond = status !== undefined || value !== undefined;
  return (
    <div
      role="listitem"
      aria-level={depth + 1}
      className="mb-1 flex min-h-row gap-1 text-2"
      style={{ paddingLeft: `calc(${depth} * var(--spacing-arrow))` }}
    >
      {fold !== undefined && (fold ? <Fold {...fold} name={name} /> : <span className="w-arrow flex-none" />)}
      <div
        className={`relative isolate flex flex-1 items-center gap-2 rounded-2 py-1 pr-2 ${fold === undefined ? 'pl-2' : 'pl-1'} ${open ? 'bg-open' : 'hover:bg-point'}`}
      >
        <RowPicture {...picture} />
        <div className="flex-1">
          <div className="flex items-baseline gap-2">
            <a href={href} aria-current={open || undefined} className="covers ring-inside flex items-baseline">
              <span className="truncate">{name}</span>
              <Marks {...marks} />
            </a>
            {count !== undefined && count > 0 && <span className="text-1 text-soft">{count}</span>}
          </div>
          {hasSecond && (
            <div className="flex items-baseline justify-between gap-2">
              {status && <Status {...status} />}
              {value !== undefined && <span className="ml-auto flex-none text-1 text-firm tabular-nums">{value}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface HeadingProps extends ComponentProps<typeof Fold> {
  depth: number;
  count: number;
}

/** A row for a value that is no record, so all of it is the button that opens and closes what is under it. */
export const HeadingRow = ({ depth, count, children, ...fold }: HeadingProps) => (
  <div role="listitem" aria-level={depth + 1}>
    <h3 className="mb-1 flex min-h-row text-2 font-2" style={{ paddingLeft: `calc(${depth} * var(--spacing-arrow))` }}>
      <Fold {...fold}>
        <Words name={fold.name} look={children} />
        <span className="ml-1 text-1 font-1 text-soft">{count}</span>
      </Fold>
    </h3>
  </div>
);
