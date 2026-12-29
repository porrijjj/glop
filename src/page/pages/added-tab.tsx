/** What is in a tab beside Details: what it lists, or what whoever brings it draws. */
import { Room } from '#page/pieces/room.tsx';
import { DrawnTab } from '#page/views/drawn-section.tsx';
import { Lost } from '#page/views/lost.tsx';
import type { GivenSection, Section } from '#page/views/section-code.ts';
import { LogTab } from './log-tab.tsx';
import { RecordsIn } from './records-in.tsx';
import { listIn } from './sections-listed.tsx';

interface Props {
  tab: Section;
  given: GivenSection;
  /** Where the page remembers what somebody did in it. How it is shown is one choice for the tab everywhere. */
  place: string;
}

export function AddedTab({ tab: one, given, place }: Props) {
  const { tab } = one;
  if (!tab) return <DrawnTab section={one} {...{ given, place }} />;
  const { count, lost, ofOne } = listIn(given.shown, given.known, { ...one, tab });
  if (count === 0)
    return (
      <Room>
        <Lost names={lost} />
      </Room>
    );
  const asks = `${given.record.id}/${tab.id}`;
  return (
    <>
      {ofOne ? (
        <LogTab {...{ asks, tab, place }} />
      ) : (
        <RecordsIn where={{ asks, place, keeps: `tab/${tab.id}` }} tab={tab} />
      )}
      {lost.length > 0 && (
        <div className="max-h-2/5 flex-none overflow-auto border-t border-line px-side pt-3 ends-3">
          <Lost names={lost} />
        </div>
      )}
    </>
  );
}
