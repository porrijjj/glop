/** The records as cards, in as many columns as there is room for. */
import type { ReactNode } from 'react';
import { recordOf, type Group, type List } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import { useFolds } from './folds.ts';
import { CardsHeading } from './group.tsx';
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

/** From how wide a view on there is room for so many, and the room between them. */
const COLUMNS = [
  { from: 1720, across: 5, look: 'grid-cols-5 gap-x-5' },
  { from: 1340, across: 4, look: 'grid-cols-4 gap-x-5' },
  { from: 881, across: 3, look: 'grid-cols-3 gap-x-5' },
];
const LEAST = { across: 2, look: 'grid-cols-2 gap-x-4' };

export function Grid({ list, place, width, empty }: Props) {
  const shown = useShown();
  const onFold = useFolds(place);
  const { groups = [], names = {} } = list.found ?? {};
  const split = isSplit(groups);
  const { across, look } = COLUMNS.find(({ from }) => width >= from) ?? LEAST;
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
      <div className={split ? '' : 'pt-4'}>
        {empty ?? (
          <Lines list={list} across={across} heights={heights} row={row} heading={split ? heading : undefined} />
        )}
      </div>
    </Room>
  );
}
