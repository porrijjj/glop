/** A view down the left side and the open record beside it. Without room for both, one takes the place of the other. */
import type { ReactNode } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { usePlace } from '#page/data/address.ts';
import { useFirst, type List } from '#page/data/lines.ts';
import { Guarded } from '#page/pieces/guarded.ts';
import { Says } from '#page/pieces/says.tsx';
import { ListSide } from './list-side.tsx';
import { OpensBesideContext } from './named.ts';

interface Props {
  list: List;
  /** What the view is about, for a screen reader. */
  name: string;
  /** There is only room for the view or for a record. */
  isNarrow: boolean;
  /** Draws the open record. */
  beside: (record: RecordId) => ReactNode;
  /** Draws the view, with the open record marked, in this much room. */
  children: (open: RecordId | undefined, width: number) => ReactNode;
}

export function Beside({ list, name, isNarrow, beside, children }: Props) {
  const { on } = usePlace();
  const first = useFirst(isNarrow ? undefined : list.found);
  const open = on ?? (isNarrow ? undefined : first);
  const drawn = (record: RecordId) => (
    <Guarded of={list.found} instead={<Says>Could not display this view.</Says>}>
      {beside(record)}
    </Guarded>
  );
  if (isNarrow && on !== undefined) return drawn(on);
  return (
    <div className="flex min-h-0 flex-1">
      <ListSide name={name} isAlone={isNarrow}>
        {(width) => <OpensBesideContext value>{children(open, width)}</OpensBesideContext>}
      </ListSide>
      {open !== undefined && <div className="flex flex-1 flex-col">{drawn(open)}</div>}
    </div>
  );
}
