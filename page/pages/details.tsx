/** All there is to know about a record, in sections of the same rank, whatever its type is. */
import { useCallback, useState } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import type { Known } from '#page/data/record.ts';
import { Room } from '#page/pieces/room.tsx';
import { Section } from '#page/pieces/section.tsx';
import { DrawnSection, hasDrawn } from '#page/views/drawn-section.tsx';
import { Kept } from '#page/views/kept.tsx';
import { useShown } from '#page/views/record.tsx';
import { hasList } from '#page/views/section-code.ts';
import { drawList, listIn } from './sections-listed.tsx';

interface Props {
  known: Known;
  /** Where the page remembers what somebody did in it. */
  place: string;
  /** Where the record it was forked from opens. */
  toOrigin: (record: RecordId) => string;
}

export function Details({ known, place, toOrigin }: Props) {
  const shown = useShown()(known.names);
  const { row, sections, files = [] } = known;
  const { areHere, onHere } = useHere(sections.flatMap(({ id, count }) => (count > 0 ? id : [])));
  const given = { record: row, files, shown, known, toOrigin };
  // One with nothing in it isn't there
  const all = shown.byId.setup.sections.flatMap((section) => {
    const { id, name: title, tab } = section;
    if (!tab) return hasDrawn(section, given) ? { id, title, holds: <DrawnSection {...{ section, ...given }} /> } : [];
    if (!hasList(shown, known, section)) return [];
    return drawList(listIn(shown, known, { ...section, tab }), { shown, row, place, isDrawn: areHere, onHere });
  });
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
