/** A section of Details that lists something. */
import type { Row } from '#calls/shapes/records.ts';
import type { Known } from '#page/data/record.ts';
import { isActivity } from '#page/data/views.ts';
import { Status } from '#page/pieces/status.tsx';
import { statusOf, type Shown } from '#page/views/facts.tsx';
import { Lost } from '#page/views/lost.tsx';
import type { Section } from '#page/views/section-code.ts';
import { Write } from '#page/views/write.tsx';
import { OwnLog, SectionTab, type Drawn, type Tab } from './section-tab.tsx';

interface Listed {
  tab: Tab;
  count: number;
  lost: readonly string[];
  /** It says what happened to the record alone. Any other is about many, such as what a user did. */
  ofOne: boolean;
  isLog: boolean;
  /** Whether people write comments in it. */
  isWritten: boolean;
}

export function listIn(
  { byId }: Shown,
  { row, sections }: Known,
  { tab, log: isLog = false }: Section & { tab: Tab },
): Listed {
  const { count = 0, lost = [] } = sections.find(({ id }) => id === tab.id) ?? {};
  const hasComments = byId.typeOf(row)?.comments === true;
  const ofOne = hasComments && isActivity(byId.setup, tab);
  return { tab, count, lost, ofOne, isLog, isWritten: hasComments && isLog };
}

/** Where the record stands is beside what happened to it. */
export function drawList(
  { tab, count, lost, ofOne, isLog, isWritten }: Listed,
  { shown, row, ...how }: Drawn & { shown: Shown; row: Row },
) {
  const { status } = isLog ? statusOf(shown, row.status) : {};
  const List = ofOne ? OwnLog : SectionTab;
  return {
    id: tab.id,
    title: tab.name,
    ...(status && { beside: <Status {...status} size="title" /> }),
    holds: (
      <div className="grid gap-4">
        {isWritten && (
          <div className="in-section mb-2">
            <Write record={row.id} />
          </div>
        )}
        {count > 0 ? (
          <List record={row.id} tab={tab} {...how} />
        ) : (
          isWritten && <p className="text-soft">No activity yet.</p>
        )}
        {lost.length > 0 && <Lost names={lost} />}
      </div>
    ),
  };
}
