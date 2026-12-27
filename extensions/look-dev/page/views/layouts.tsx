import { InSectionContext, Timeline } from '#page/for-pieces.ts';
import { HARBOR_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { BOARD, GRID, LIST, TABLE } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole, WithRecord } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Layouts() {
  return (
    <Topic
      name="View layouts"
      about="Tabs can display records in any of these views, always in this order, keeping your search, filters, grouping, and sort when you switch. Extensions can add more views."
    >
      <Example
        name="List"
        about="Best for working through records one by one, and the only view that shows the open record beside the list. Narrow containers show one at a time."
        wide
      >
        <WithRecord name="List" start={LIST} />
      </Example>
      <Example name="Grid" about="Best for scanning records by thumbnail." wide>
        <Whole name="Grid" start={GRID} />
      </Example>
      <Example
        name="Table"
        about="Best for comparing properties, with sticky column headings. Click any column heading to sort by it."
        wide
      >
        <Whole name="Table" start={TABLE} scrolls />
      </Example>
      <Example
        name="Board"
        about="Best for tracking progress across columns for each status or property. Boards can keep empty columns visible, such as Done."
        wide
      >
        <Whole name="Board" start={BOARD} />
      </Example>
      <Example name="Timeline" about="Chronological activity grouped by day, newest first." wide>
        <div className="whole pads">
          <InSectionContext value>
            <Timeline list={HARBOR_LOG} place="look-dev/timeline" />
          </InSectionContext>
        </div>
      </Example>
    </Topic>
  );
}
