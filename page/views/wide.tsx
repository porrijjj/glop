/** Every view but the list. */
import type { ComponentProps } from 'react';
import { Board } from './board.tsx';
import { Grid } from './grid.tsx';
import { RecordTable } from './record-table.tsx';
import { Timeline } from './timeline.tsx';

interface Props extends ComponentProps<typeof Grid>, ComponentProps<typeof RecordTable> {
  view: string;
}

/** The views that have all of the room, where a record opens over them. */
export function Wide({ view, width, empty, ...props }: Props) {
  if (view === 'timeline') return <Timeline {...props} empty={empty} />;
  if (view === 'table' && empty === null) return <RecordTable {...props} />;
  // What a board always has is there without any records
  if (view === 'board' && props.found.groups.length > 0) return <Board {...props} />;
  return <Grid {...props} width={width} empty={empty} />;
}
