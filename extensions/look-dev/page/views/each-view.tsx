import { HARBOR_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { BOARD, GRID, LIST, TABLE } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function EachView() {
  return (
    <Topic
      name="Every view"
      about="A tab offers those that fit its records, always in this order. An extension can bring others."
    >
      <Example
        name="List"
        about="To go through records one by one. It is the only one that shows the open record beside it."
      >
        <div className="as-list">
          <Whole name="List" list={LIST} open="boat" />
        </div>
      </Example>
      <Example name="Grid" about="To find something by how it looks." wide>
        <Whole name="Grid" list={GRID} />
      </Example>
      <Example
        name="Table"
        about="To compare facts. A click on a column sorts by it, and the names stay in sight."
        wide
      >
        <Whole name="Table" list={TABLE} />
      </Example>
      <Example
        name="Board"
        about="To see what stands where. Its columns are what the tab is grouped by, and an empty one stays."
        wide
      >
        <Whole name="Board" list={BOARD} />
      </Example>
      <Example
        name="Timeline"
        about="Only for activity. The newest is first, under its day, with the record it is about."
        wide
      >
        <Whole name="Timeline" list={HARBOR_LOG} />
      </Example>
    </Topic>
  );
}
