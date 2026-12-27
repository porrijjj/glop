import { InSectionContext, Timeline } from '#page/for-pieces.ts';
import { HARBOR_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { BOARD, GRID, LIST, TABLE } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole, WithRecord } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Layouts() {
  return (
    <Topic
      name="View layouts"
      about="A tab can show its records in each of these, always offered in this order. Switching keeps the search, the filters, the groups, and the order. Extensions can add views of their own."
    >
      <Example
        name="List"
        about="Best for working through records one by one. The only view with the open record beside it. In a narrow place only one of the two shows."
        wide
      >
        <WithRecord name="List" start={LIST} />
      </Example>
      <Example name="Grid" about="Best for finding records by their picture." wide>
        <Whole name="Grid" start={GRID} />
      </Example>
      <Example
        name="Table"
        about="Best for comparing properties. Click a column heading to sort by it. The headings stay in place while you scroll."
        wide
      >
        <Whole name="Table" start={TABLE} scrolls />
      </Example>
      <Example
        name="Board"
        about="Best for seeing how work moves. One column for each status or other property, and a board can keep a column that is empty, such as Done."
        wide
      >
        <Whole name="Board" start={BOARD} />
      </Example>
      <Example name="Timeline" about="What happened, newest first, under a heading for each day." wide>
        <div className="whole pads">
          <InSectionContext value>
            <Timeline list={HARBOR_LOG} place="look-dev/timeline" />
          </InSectionContext>
        </div>
      </Example>
    </Topic>
  );
}
