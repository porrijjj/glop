/** What shows beside a name when you point at it: the card of its record, or all of a name that was cut short. */
import { useQuery } from '@tanstack/react-query';
import { recordId } from '#calls/shapes/ids.ts';
import { useConnection } from '#page/data/connection.ts';
import { useProject } from '#page/data/project.ts';
import { useCutWords } from '#page/pieces/cut-words.ts';
import { Glance } from '#page/pieces/glance.tsx';
import { RecordCard, useShown } from '#page/views/record.tsx';

export function BesideName() {
  useCutWords();
  return <Glance draw={(id) => <Shown key={id} id={id} />} />;
}

function Shown({ id }: { id: string }) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const shown = useShown();
  const { data } = useQuery(ask.show.queryOptions({ project, name: recordId.parse(id) }));
  return data && <RecordCard shown={shown(data.names)} row={data.row} />;
}
