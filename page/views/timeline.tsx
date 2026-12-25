/** What happened, newest first, under a heading for each day. */
import type { ReactNode } from 'react';
import { eventOf, type Group, type List } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import { DayHeading } from '#page/pieces/timeline.tsx';
import { RecordEvent } from './event.tsx';
import { useOpened } from './folds.ts';
import { Lines, type Side } from './lines.tsx';
import { OwnEvent } from './own-event.tsx';
import { useShown } from './record.tsx';

interface Props {
  list: List;
  place: string;
  /** It is about a single record, which therefore isn't named. */
  ofOne?: boolean;
  /** In place of the events, when there are none. */
  empty?: ReactNode;
}

const heights = { heading: 57, row: 65 };

const heading = ({ value }: Group, at: number) => <DayHeading day={String(value?.choice)} first={at === 0} />;

export function Timeline({ list, place, ofOne = false, empty }: Props) {
  const shown = useShown();
  const opened = useOpened(`${place}/results`);
  const row = ({ lines: [line], isLast: last, names, about }: Side) => {
    const event = eventOf(line);
    if (!line || !event) return null;
    const props = { shown: shown(names), event, last, fold: opened(line.key) };
    return ofOne ? <OwnEvent {...props} /> : <RecordEvent {...props} beside={about[event.record]} />;
  };
  return <Room kind="read">{empty ?? <Lines list={list} heights={heights} row={row} heading={heading} />}</Room>;
}
