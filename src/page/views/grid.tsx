/** The records as cards, in as many columns as there is room for. */
import { use } from 'react';
import { recordOf, type Group } from '#page/data/lines.ts';
import { InSectionContext, Room } from '#page/pieces/room.tsx';
import type { Shown } from './facts.tsx';
import { CardsHeading } from './group.tsx';
import { columnsIn } from './lay-out.ts';
import { Lines, type Side } from './lines.tsx';
import { RecordCard } from './record.tsx';
import { isSplit } from './rows.ts';
import type { GivenView } from './view-code.ts';

const heights = { heading: 60, row: 260 };

export function Grid({ list, place, width }: GivenView) {
  const split = isSplit(list.found.groups);
  const isBelowEdge = !use(InSectionContext) && !split;
  const { across, look } = columnsIn(width);
  const row = ({ lines, isLast, shown }: Side) => {
    const below = split ? 'pb-5' : '';
    return (
      <div className={`grid items-start ${look} ${isLast ? below : 'pb-4'}`}>
        {lines.map((line) => {
          const record = recordOf(line);
          return record && <RecordCard key={line?.key} shown={shown} row={record} />;
        })}
      </div>
    );
  };
  const heading = (group: Group, at: number, shown: Shown) => <CardsHeading {...{ shown, group, at, place }} />;
  return (
    <Room kind="cards">
      <div className={isBelowEdge ? 'pt-4' : ''}>
        <Lines {...{ list, across, heights, row, heading }} />
      </div>
    </Room>
  );
}
