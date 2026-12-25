/** The groups of a tab side by side, as columns that each scroll by themselves. */
import { use, useCallback, useState } from 'react';
import { recordOf, type Group, type Listed } from '#page/data/lines.ts';
import { ColumnHeading } from '#page/pieces/heading.tsx';
import { Room, RoomContext } from '#page/pieces/room.tsx';
import { headingOf } from './group.tsx';
import { Kept } from './kept.tsx';
import { Lines, type Side } from './lines.tsx';
import { RecordCard, useShown } from './record.tsx';
import type { GivenView } from './view-code.ts';
import { useThings } from './words.ts';

const heights = { heading: 0, row: 260 };

export const Board = ({ list, place }: GivenView) => (
  <Room kind="board">
    <Kept place={`${place}/board`} />
    <div className="board-columns">
      {list.found.groups.map((group) => (
        <Column key={group.key} list={list} group={group} />
      ))}
    </div>
  </Room>
);

function card({ lines: [line], shown, isLast }: Side) {
  const record = recordOf(line);
  return <div className={isLast ? 'pb-1' : 'pb-4'}>{record && <RecordCard shown={shown} row={record} />}</div>;
}

function Column({ list, group }: { list: Listed; group: Group }) {
  const { found } = list;
  const shown = useShown();
  const { many } = useThings(found);
  const [isNear, ref] = useNear();
  const { children, ...heading } = headingOf(shown(found.names), group);
  return (
    <section ref={ref} aria-label={heading.name} className="flex min-h-0 flex-col gap-3">
      <ColumnHeading {...heading}>{children}</ColumnHeading>
      {isNear && (
        <Room kind="column">
          {group.count === 0 ? (
            <p className="text-2 text-soft">No {many}</p>
          ) : (
            <Lines list={list} under={group.key} heights={heights} row={card} />
          )}
        </Room>
      )}
    </section>
  );
}

/** Whether something is in the room around it or close to it, so a board can have any number of columns. */
function useNear() {
  const room = use(RoomContext);
  const [isNear, setNear] = useState(false);
  const ref = useCallback(
    (box: HTMLElement | null) => {
      const seen = new IntersectionObserver(([last]) => setNear(last?.isIntersecting ?? false), {
        root: room,
        rootMargin: '0px 50%',
      });
      if (box) seen.observe(box);
      return () => seen.disconnect();
    },
    [room],
  );
  return [isNear, ref] as const;
}
