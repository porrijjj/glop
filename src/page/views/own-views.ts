/** The views of glopper. An extension names a file for this. */
import { Board } from './board.tsx';
import { Grid } from './grid.tsx';
import { List } from './list.tsx';
import { RecordTable } from './record-table.tsx';
import { Timeline } from './timeline.tsx';
import type { ViewCode } from './view-code.ts';

export const OWN_VIEWS: Readonly<Partial<Record<string, ViewCode>>> = {
  list: List,
  grid: Grid,
  table: RecordTable,
  board: Board,
  timeline: Timeline,
};
