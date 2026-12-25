/** What happened, newest first, under a heading for each day. */
import type { ReactNode } from 'react';
import { eventOf, type Group, type List } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import { DayHeading } from '#page/pieces/timeline.tsx';
import { RecordEvent } from './event.tsx';
import { useOpened } from './folds.ts';
import { Lines, type Side } from './lines.tsx';
import { useShown } from './record.tsx';

interface Props {
  list: List;
  place: string;
  /** In place of the events, when there are none. */
  empty: ReactNode;
}

const heights = { heading: 57, row: 65 };

const heading = ({ value }: Group, at: number) => <DayHeading day={String(value?.choice)} first={at === 0} />;

export function Timeline({ list, place, empty }: Props) {
  const shown = useShown();
  const opened = useOpened(`${place}/results`);
  const row = ({ lines: [line], isLast, names, about }: Side) => {
    const event = eventOf(line);
    return (
      line &&
      event && (
        <RecordEvent
          shown={shown(names)}
          event={event}
          beside={about[event.record]}
          last={isLast}
          fold={opened(line.key)}
        />
      )
    );
  };
  return <Room kind="read">{empty ?? <Lines list={list} heights={heights} row={row} heading={heading} />}</Room>;
}
