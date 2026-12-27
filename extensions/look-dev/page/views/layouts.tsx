import { HARBOR_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { BOARD, GRID, LIST, TABLE } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Layouts() {
  return (
    <Topic
      name="View layouts"
      about="Tabs offer each applicable layout in this fixed order; extensions can add custom views."
    >
      <Example
        name="List"
        about="Best for working through records one by one. The only view that shows the open record in a split layout beside the list."
      >
        <div className="as-list">
          <Whole name="List" list={LIST} open="boat" />
        </div>
      </Example>
      <Example name="Grid" about="Card grid best for browsing and finding records visually." wide>
        <Whole name="Grid" list={GRID} />
      </Example>
      <Example
        name="Table"
        about="Columnar layout for comparing properties across records, with sticky headers and click-to-sort columns."
        wide
      >
        <Whole name="Table" list={TABLE} />
      </Example>
      <Example
        name="Board"
        about="Column view grouped by a property such as status, keeping configured empty columns visible."
        wide
      >
        <Whole name="Board" list={BOARD} />
      </Example>
      <Example
        name="Timeline"
        about="Chronological activity feed grouped by day, newest first, leading with the affected record."
        wide
      >
        <Whole name="Timeline" list={HARBOR_LOG} />
      </Example>
    </Topic>
  );
}
