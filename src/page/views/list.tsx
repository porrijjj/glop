/** The records as rows, each with its picture, so somebody can work through them one by one. */
import { recordOf, type Group } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import type { Shown } from './facts.tsx';
import { useFolds } from './folds.ts';
import { RowComing } from './line-coming.tsx';
import { Lines, type Side } from './lines.tsx';
import { RecordRow, RowsHeading } from './list-row.tsx';
import { useNextSpot } from './next-spot.ts';
import { standingOf } from './standing.ts';
import type { GivenView } from './view-code.ts';

const heights = { heading: 40, row: 51 };

export function List({ list, place, open }: GivenView) {
  const onFold = useFolds(place);
  const { found } = list;
  const spot = useNextSpot(place, found, open);
  const row = ({ group, lines: [line], shown }: Side) => {
    const record = recordOf(line);
    if (!line || !record) return <RowComing />;
    const standing = standingOf(found, group, line, onFold);
    return <RecordRow {...{ shown, found, open }} row={record} {...standing} />;
  };
  const heading = (group: Group, _: number, shown: Shown) => <RowsHeading {...{ shown, found, open, group, onFold }} />;
  return (
    <Room kind="list">
      <div role="list">
        <Lines {...{ list, heights, row, heading, spot }} />
      </div>
    </Room>
  );
}
