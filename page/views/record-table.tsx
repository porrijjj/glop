/** The records as rows, with a column for each property that at least one of them has something for. */
import { Room } from '#page/pieces/room.tsx';
import { Table } from '#page/pieces/table.tsx';
import { useColumns, useFacts } from './columns.tsx';
import { useFolds } from './folds.ts';
import { Kept } from './kept.tsx';
import { Lines } from './lines.tsx';
import { isSplit, layRows } from './rows.ts';
import { useShown } from './record.tsx';
import { LinesHeading, RecordLine } from './table-row.tsx';
import type { GivenView } from './view-code.ts';

const heights = { heading: 33, row: 37 };

export function RecordTable({ list, place, keeps, name }: GivenView) {
  const { found } = list;
  const onFold = useFolds(place);
  const facts = useFacts(found);
  const { groups, names } = found;
  const columns = useColumns(useShown()(names), keeps, found, facts);
  const split = isSplit(groups);
  return (
    <Room kind="table">
      <Kept place={`${place}/table`} across />
      <Table label={name} columns={columns} count={layRows(groups, 1, split).count}>
        <Lines
          list={list}
          heights={heights}
          heading={(group, at, shown) => <LinesHeading {...{ shown, found, facts, group, at, onFold }} />}
          row={({ group, lines: [line], shown, at }) =>
            line && <RecordLine {...{ shown, found, facts, group, line, at, onFold }} />
          }
        />
      </Table>
    </Room>
  );
}
