/** The views of Glopper. An extension names a file for this. */
import type { ComponentType } from 'react';
import { Board } from './board.tsx';
import { Grid } from './grid.tsx';
import { List } from './list.tsx';
import { RecordTable } from './record-table.tsx';
import { CardsComing, ListComing, RowsComing, TableComing } from './shapes.tsx';
import { Timeline } from './timeline.tsx';
import type { ViewCode } from './view-code.ts';

interface OwnView {
  readonly Drawn: ViewCode;
  /** Its shape while its records aren't there yet. */
  readonly Coming: ComponentType<{ width: number }>;
}

export const OWN_VIEWS = {
  list: { Drawn: List, Coming: ListComing },
  grid: { Drawn: Grid, Coming: CardsComing },
  table: { Drawn: RecordTable, Coming: TableComing },
  board: { Drawn: Board, Coming: CardsComing },
  timeline: { Drawn: Timeline, Coming: RowsComing },
} satisfies Readonly<Record<string, OwnView>>;

const byId: Readonly<Partial<Record<string, OwnView>>> = OWN_VIEWS;
/** None for one that an extension brings. */
export const ownView = (id: string): OwnView | undefined => byId[id];
