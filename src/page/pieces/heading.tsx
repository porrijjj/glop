/** What stands above records that have something in common. */
import type { ComponentProps, ReactNode } from 'react';
import { Fold } from './fold.tsx';
import { TypeIcon, type Sign } from './record-name.tsx';

interface NameProps {
  name: string;
  /** How a value looks that is no record, such as a status or a pill. */
  children?: ReactNode;
  /** It is a record, which opens. */
  record?: { href: string; sign: Sign };
  /** What goes before the name of a record, such as From. */
  before?: string;
  /** Left out while nobody knows it. */
  count?: number | undefined;
}

/** What a value of a group is called, or how it looks. A status is bold. */
export const Words = ({ name, look }: { name: string; look: ReactNode }) =>
  look === undefined ? name : <span className="font-3">{look}</span>;

const Count = ({ count }: Pick<NameProps, 'count'>) => <span className="text-1 font-1 text-soft">{count}</span>;

function Name({ name, children, record, before, count }: NameProps) {
  if (!record)
    return (
      <span className="flex items-baseline gap-2">
        {children ?? name}
        <Count count={count} />
      </span>
    );
  return (
    <span className="relative isolate flex items-center rounded-2 pr-2 pl-1 hover:bg-point">
      <span className="flex items-baseline gap-2">
        <a href={record.href} className="covers flex items-baseline gap-1">
          {before}
          <TypeIcon {...record.sign} />
          <span className="truncate">{name}</span>
        </a>
        <Count count={count} />
      </span>
    </span>
  );
}

type Folding = Pick<ComponentProps<typeof Fold>, 'open' | 'onFold'>;

/** Above a group of cards or tiles. It has the room above and below it, so every group stands alike. */
export function GroupHeading({ first, open, onFold, children, ...named }: NameProps & Folding & { first: boolean }) {
  const fold = { name: named.name, open, onFold };
  return (
    <div className={`pt-4 ${open ? 'pb-3' : 'pb-4'} ${first ? '' : 'border-t border-line'}`}>
      <h3 className="-ml-1 flex min-h-control-2 text-3 font-2">
        {named.record ? (
          <>
            <Fold {...fold} />
            <Name {...named} />
          </>
        ) : (
          <Fold {...fold}>
            <Name {...named}>
              <Words name={named.name} look={children} />
            </Name>
          </Fold>
        )}
      </h3>
    </div>
  );
}

/** Above a column of a board, which doesn't fold. */
export const ColumnHeading = (named: NameProps) => (
  <h3 className="flex min-h-control-1 items-center text-2 font-2">
    <Name {...named} />
  </h3>
);
