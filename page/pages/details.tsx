/** All there is to know about a record, in sections of the same rank, whatever its type is. */
import { useCallback, useState } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Known } from '#page/data/record.ts';
import { Room } from '#page/pieces/room.tsx';
import { Section } from '#page/pieces/section.tsx';
import { Kept } from '#page/views/kept.tsx';
import { useShown } from '#page/views/record.tsx';
import { drawTab, tabsOf } from './sections-listed.tsx';
import { aboutIt, tellsOf } from './sections-told.tsx';

interface Props {
  known: Known;
  /** Where the page remembers what somebody did in it. */
  place: string;
  /** Where the record it was forked from opens. */
  toOrigin: (record: RecordId) => string;
}

export function Details({ known, place, toOrigin }: Props) {
  const shown = useShown()(known.names);
  const { records, logs } = tabsOf(shown, known);
  const { areHere, onHere } = useHere([...records, ...logs].filter(({ count }) => count > 0).map(({ tab }) => tab.id));
  const draw = (one: (typeof logs)[number]) => drawTab(one, { shown, row: known.row, place, isDrawn: areHere, onHere });
  const all = [
    ...aboutIt(shown, known),
    ...records.map(draw),
    ...tellsOf({ shown, row: known.row, stands: logs.length === 0, toOrigin }),
    ...logs.map(draw),
  ];
  return (
    <Room kind="sections">
      {areHere && <Kept place={place} />}
      <div className={areHere ? '' : 'hidden'}>
        {all.map(({ id, holds, ...section }, i) => (
          <Section key={id} first={i === 0} {...section}>
            {holds}
          </Section>
        ))}
      </div>
    </Room>
  );
}

/** Whether each of these has been here once, so all of them are drawn together the first time. */
function useHere(ids: readonly string[]) {
  const [here, setHere] = useState<readonly string[]>([]);
  const [were, setWere] = useState(false);
  const areHere = were || ids.every((id) => here.includes(id));
  if (areHere && !were) setWere(true);
  const onHere = useCallback((id: string) => setHere((all) => (all.includes(id) ? all : [...all, id])), []);
  return { areHere, onHere };
}
