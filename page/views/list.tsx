/** The records down the left side and the open one beside them. Without room for both, one takes the place of the other. */
import type { ReactNode } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { usePlace } from '#page/data/address.ts';
import { useFirst, type List as Listed } from '#page/data/lines.ts';
import { Rows } from './list-rows.tsx';
import { ListSide } from './list-side.tsx';

interface Props {
  list: Listed;
  place: string;
  /** What the list is about, for a screen reader. */
  name: string;
  /** There is only room for the list or for a record. */
  isNarrow: boolean;
  /** Draws the open record. */
  beside: (record: RecordId) => ReactNode;
  /** In place of the rows, when there are none. */
  empty: ReactNode;
}

export function List({ list, place, name, isNarrow, beside, empty }: Props) {
  const { on } = usePlace();
  const first = useFirst(isNarrow ? undefined : list.found);
  const open = on ?? (isNarrow ? undefined : first);
  if (isNarrow && on !== undefined) return beside(on);
  return (
    <div className="flex min-h-0 flex-1">
      <ListSide name={name} isAlone={isNarrow}>
        {empty ?? <Rows list={list} place={place} open={open} />}
      </ListSide>
      {open !== undefined && <div className="flex flex-1 flex-col">{beside(open)}</div>}
    </div>
  );
}
