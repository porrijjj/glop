/** What a section of Details lists: the records that belong to one, as in any other tab, or what happened to it. */
import { useLayoutEffect } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useList, useSpot } from '#page/data/lines.ts';
import type { Setup } from '#page/data/project.ts';
import { InSectionContext } from '#page/pieces/room.tsx';
import { Says } from '#page/pieces/says.tsx';
import { LinesComing } from '#page/pieces/skeleton.tsx';
import { Timeline } from '#page/views/timeline.tsx';
import { View } from '#page/views/view.tsx';
import { useTab } from './question.ts';

export interface Drawn {
  /** Where Details is. What you look for is about this record, and how it is shown is one choice for the section everywhere. */
  place: string;
  /** The line that has to be seen in what happened to the record alone. */
  at: string | undefined;
  /** Nothing is drawn until every section can be, unless that takes long, so all of them come at once and where you were is there again. */
  isDrawn: boolean;
  /** Told once this one can be. */
  onHere: (section: string) => void;
}

export type Tab = Setup['pages'][number]['tabs'][number];

interface Props extends Drawn {
  record: RecordId;
  tab: Tab;
}

function useTold(isHere: boolean, { tab: { id }, onHere }: Props) {
  useLayoutEffect(() => {
    if (isHere) onHere(id);
  }, [isHere, id, onHere]);
}

/** In its place while it isn't here, or why it doesn't come. */
const Coming = ({ why }: { why: string | undefined }) => (why === undefined ? <LinesComing /> : <Says>{why}</Says>);

export function SectionTab(props: Props) {
  const { record, tab, place: details, isDrawn } = props;
  const [place, keeps] = [`${details}/${tab.id}`, `section/${tab.id}`];
  const { list, offers } = useTab({ asks: `${record}/${tab.id}`, place, keeps }, tab);
  const { found, error } = list;
  useTold(Boolean(error ?? (found && offers)), props);
  if (!isDrawn) return null;
  if (!found || !offers) return <Coming why={error?.message} />;
  return (
    <InSectionContext value>
      <div className="tab-in-section">
        <View {...{ place, keeps, tab, offers }} list={{ ...list, found }} />
      </div>
    </InSectionContext>
  );
}

export function OwnLog(props: Props) {
  const { record, tab, place: details, at, isDrawn } = props;
  const place = `${details}/${tab.id}`;
  const list = useList({ tab: `${record}/${tab.id}`, view: tab.first }, place);
  const { found, error } = list;
  const { spot, isComing } = useSpot(found, at === undefined ? undefined : `${record}/${at}`);
  // It is there at once with that line, and not first at the top
  useTold(Boolean(error ?? (found && !isComing)), props);
  if (!isDrawn) return null;
  if (!found) return <Coming why={error?.message} />;
  return (
    <InSectionContext value>
      <Timeline ofOne list={{ ...list, found }} place={place} chosen={at} {...{ spot, isComing }} />
    </InSectionContext>
  );
}
