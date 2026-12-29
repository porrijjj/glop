/** What happened, newest first, under a heading for each day. */
import { eventOf, type Group, type Listed } from '#page/data/lines.ts';
import { Room } from '#page/pieces/room.tsx';
import { DayHeading } from '#page/pieces/timeline.tsx';
import { RecordEvent } from './event.tsx';
import { useOpened } from './folds.ts';
import type { Spot } from './go-to.ts';
import { RowComing } from './line-coming.tsx';
import { Lines, type Side } from './lines.tsx';
import { useOnce } from './next-spot.ts';
import { OwnEvent } from './own-event.tsx';

interface Props {
  list: Listed;
  place: string;
  /** It is about a single record, which therefore isn't named. */
  ofOne?: boolean;
  /** The line of that record that has to be seen, by the ID it has there, and where it stands. */
  chosen?: string | undefined;
  spot?: (Spot & { key?: string | undefined }) | null;
  /** Whether Glopper is still asked where that is. */
  isComing?: boolean;
}

const heights = { heading: 57, row: 65 };

const heading = ({ value }: Group, at: number) => <DayHeading day={String(value?.choice)} first={at === 0} />;

export function Timeline({ list, place, ofOne = false, chosen, spot = null, isComing = false }: Props) {
  const next = useOnce(place, chosen, { spot, isComing });
  const opened = useOpened(`${place}/results`);
  const row = ({ lines: [line], isLast: last, shown, about }: Side) => {
    const event = eventOf(line);
    if (!line || !event) return <RowComing />;
    const props = { shown, event, last, fold: opened(line.key) };
    const own = line.key === spot?.key ? chosen : undefined;
    return ofOne ? (
      <OwnEvent {...props} chosen={own} />
    ) : (
      <RecordEvent {...props} place={place} beside={about[event.record]} />
    );
  };
  return (
    <Room kind="read">
      <Lines {...{ list, heights, row, heading }} spot={next} />
    </Room>
  );
}
