/** The rows of the list. */
import { useEffect } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { recordOf, useSpot, type Group, type List } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useFolds } from './folds.ts';
import { isSplit } from './group.tsx';
import { Lines, type Side } from './lines.tsx';
import { RecordRow, RowsHeading } from './list-row.tsx';
import { useShown } from './record.tsx';

const heights = { heading: 40, row: 51 };

export function Rows({ list, place, open }: { list: List; place: string; open: RecordId | undefined }) {
  const shown = useShown();
  const onFold = useFolds(place);
  const { found } = list;
  const spot = useNextSpot(place, found, open);
  if (!found) return null;
  const split = isSplit(found.groups);
  const row = ({ group, lines: [line], names }: Side) => {
    const record = recordOf(line);
    if (!line || !record) return null;
    const { key, children } = line;
    const arrow = children > 0 ? { open: line.open, onFold: onFold(key) } : null;
    const depth = line.depth + (split ? group.depth + 1 : 0);
    const fold = found.nests ? { fold: arrow } : {};
    return <RecordRow shown={shown(names)} found={found} open={open} row={record} depth={depth} {...fold} />;
  };
  const heading = (group: Group) => (
    <RowsHeading shown={shown(found.names)} found={found} open={open} group={group} onFold={onFold} />
  );
  return <Lines list={list} heights={heights} row={row} heading={split ? heading : undefined} spot={spot} />;
}

/** Where another open record stands, so the list goes there once. Otherwise it stays where somebody put it. */
function useNextSpot(place: string, found: List['found'], open: RecordId | undefined) {
  const [shown, setShown] = useMemory(memory.shown, place);
  const spot = useSpot(found, shown === open ? undefined : open);
  useEffect(() => {
    if (spot && open !== undefined) setShown(open);
  }, [spot, open, setShown]);
  return spot;
}
