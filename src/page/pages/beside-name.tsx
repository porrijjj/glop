/** What shows beside a name when you point at it: the card of its record, or all of a name that was cut short. */
import type { ReactNode } from 'react';
import { recordId } from '#calls/shapes/ids.ts';
import { useRecord } from '#page/data/record.ts';
import { useTitles } from '#page/pieces/titles.ts';
import { Glance } from '#page/pieces/glance.tsx';
import { RecordCard, useShown } from '#page/views/record.tsx';

export function BesideName({ children }: { children: ReactNode }) {
  useTitles();
  return <Glance draw={(id) => <Shown key={id} id={id} />}>{children}</Glance>;
}

function Shown({ id }: { id: string }) {
  const shown = useShown();
  const { data } = useRecord(recordId.parse(id));
  return data && <RecordCard shown={shown(data.names)} row={data.row} />;
}
