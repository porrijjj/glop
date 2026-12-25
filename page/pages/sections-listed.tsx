/** The sections of Details that hold a list, in the order the project has them. */
import type { Row } from '#calls/shapes/records.ts';
import type { Setup } from '#page/data/project.ts';
import type { Known } from '#page/data/record.ts';
import { isActivity } from '#page/data/views.ts';
import { Status } from '#page/pieces/status.tsx';
import { statusOf, type Shown } from '#page/views/facts.tsx';
import { Lost } from '#page/views/lost.tsx';
import { Write } from '#page/views/write.tsx';
import { OwnLog, SectionTab, type Drawn } from './section-tab.tsx';

interface Listed {
  tab: Setup['sections'][number];
  count: number;
  lost: readonly string[];
  /** It is about the record alone. Any other is about many, such as what a user did. */
  ofOne: boolean;
  /** It holds what happened, and not records. */
  isLog: boolean;
}

/** Those it has. The activity of what people can comment on is there from the start. */
export function tabsOf({ byId }: Shown, { row, sections }: Known) {
  const { setup, typeOf } = byId;
  const ofOne = typeOf(row)?.comments === true;
  const all = setup.sections.flatMap((tab): Listed[] => {
    const known = sections.find(({ id }) => id === tab.id);
    const isLog = isActivity(setup, tab);
    const isOwn = ofOne && isLog;
    return known || isOwn ? [{ tab, count: known?.count ?? 0, lost: known?.lost ?? [], ofOne: isOwn, isLog }] : [];
  });
  return { records: all.filter(({ isLog }) => !isLog), logs: all.filter(({ isLog }) => isLog) };
}

/** Where the record stands is beside what happened to it. */
export function drawTab(
  { tab, count, lost, ofOne, isLog }: Listed,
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
        {ofOne && (
          <div className="in-section mb-2">
            <Write record={row.id} />
          </div>
        )}
        {count > 0 ? (
          <List record={row.id} tab={tab} {...how} />
        ) : (
          ofOne && <p className="text-soft">No activity yet.</p>
        )}
        {lost.length > 0 && <Lost names={lost} />}
      </div>
    ),
  };
}
