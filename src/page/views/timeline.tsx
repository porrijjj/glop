/** What happened, newest first, under a heading for each day. */
import { eventOf, type Group, type Listed } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import { DayHeading } from '#page/pieces/timeline.tsx';
import { RecordEvent } from './event.tsx';
import { useOpened } from './folds.ts';
import { Lines, type Side } from './lines.tsx';
import { OwnEvent } from './own-event.tsx';

interface Props {
  list: Listed;
  place: string;
  /** It is about a single record, which therefore isn't named. */
  ofOne?: boolean;
}

const heights = { heading: 57, row: 65 };

const heading = ({ value }: Group, at: number) => <DayHeading day={String(value?.choice)} first={at === 0} />;

export function Timeline({ list, place, ofOne = false }: Props) {
  const opened = useOpened(`${place}/results`);
  const row = ({ lines: [line], isLast: last, shown, about }: Side) => {
    const event = eventOf(line);
    if (!line || !event) return null;
    const props = { shown, event, last, fold: opened(line.key) };
    return ofOne ? <OwnEvent {...props} /> : <RecordEvent {...props} place={place} beside={about[event.record]} />;
  };
  return (
    <Room kind="read">
      <Lines {...{ list, heights, row, heading }} />
    </Room>
  );
}
