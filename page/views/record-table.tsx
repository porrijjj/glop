/** The records as rows, with a column for each property that at least one of them has something for. */
import type { Found, Group, List } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import { Table } from '#page/pieces/table.tsx';
import { useColumns, useFacts } from './columns.tsx';
import { useFolds } from './folds.ts';
import { Kept } from './kept.tsx';
import { Lines, type Side } from './lines.tsx';
import { useShown } from './record.tsx';
import { isSplit, layRows } from './rows.ts';
import { LinesHeading, RecordLine } from './table-row.tsx';

interface Props {
  list: List;
  found: Found;
  place: string;
  /** Where the page remembers what it is sorted by. */
  keeps: string;
  /** What it is about, for a screen reader. */
  name: string;
}

const heights = { heading: 33, row: 37 };

export function RecordTable({ list, found, place, keeps, name }: Props) {
  const shown = useShown();
  const onFold = useFolds(place);
  const facts = useFacts(found);
  const { groups, names } = found;
  const columns = useColumns(shown(names), keeps, found, facts);
  const split = isSplit(groups);
  const row = ({ group, lines: [line], names: here, at }: Side) =>
    line && <RecordLine shown={shown(here)} {...{ found, facts, group, line, at, onFold }} />;
  const heading = (group: Group, at: number) => (
    <LinesHeading shown={shown(names)} {...{ found, facts, group, at, onFold }} />
  );
  return (
    <Room kind="table">
      <Kept place={`${place}/table`} across />
      <Table label={name} columns={columns} count={layRows(groups, 1, split).count}>
        <Lines list={list} heights={heights} row={row} heading={split ? heading : undefined} />
      </Table>
    </Room>
  );
}
