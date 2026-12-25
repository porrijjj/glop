/** The records as cards, in as many columns as there is room for. */
import { use, type ReactNode } from 'react';
import { recordOf, type Group, type List } from '#page/data/lines.ts';
import { InSectionContext, Room } from '#page/pieces/room.tsx';
import { useFolds } from './folds.ts';
import { CardsHeading } from './group.tsx';
import { columnsIn } from './lay-out.ts';
import { Lines, type Side } from './lines.tsx';
import { RecordCard, useShown } from './record.tsx';
import { isSplit } from './rows.ts';

interface Props {
  list: List;
  place: string;
  /** How wide the view is. */
  width: number;
  /** In place of the cards, when there are none. */
  empty: ReactNode;
}

const heights = { heading: 60, row: 260 };

export function Grid({ list, place, width, empty }: Props) {
  const shown = useShown();
  const onFold = useFolds(place);
  const { groups = [], names = {} } = list.found ?? {};
  const split = isSplit(groups);
  const isBelowEdge = !use(InSectionContext) && !split;
  const { across, look } = columnsIn(width);
  const row = ({ lines, isLast, names: here }: Side) => {
    const below = split ? 'pb-5' : '';
    return (
      <div className={`grid items-start ${look} ${isLast ? below : 'pb-4'}`}>
        {lines.map((line) => {
          const record = recordOf(line);
          return record && <RecordCard key={line?.key} shown={shown(here)} row={record} />;
        })}
      </div>
    );
  };
  const heading = (group: Group, at: number) => (
    <CardsHeading shown={shown} names={names} group={group} isFirst={at === 0} onFold={onFold} />
  );
  return (
    <Room kind="cards">
      <div className={isBelowEdge ? 'pt-4' : ''}>
        {empty ?? (
          <Lines list={list} across={across} heights={heights} row={row} heading={split ? heading : undefined} />
        )}
      </div>
    </Room>
  );
}
