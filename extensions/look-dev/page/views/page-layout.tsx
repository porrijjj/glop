import { Room, Tabs } from '#page/for-pieces.ts';
import { GRID } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

const TABS = [
  ['board', 'Open work'],
  ['check', 'Completed work'],
  ['shapes', 'Assets'],
  ['person', 'Team'],
  ['clock', 'Activity'],
  ['wrench', 'Tools'],
  ['sound', 'Sounds'],
  ['house', 'Harbor'],
  ['star', 'Release'],
] as const;

export default function PageLayout() {
  return (
    <Topic
      name="Page layout"
      about="Tabs and toolbar stay pinned while only the content below scrolls. Views adapt to their container width rather than the window width."
    >
      <Example
        name="Tabs"
        about="Always stays on a single row, fading overflowing edges with scroll arrows when tabs exceed the available width."
        wide
      >
        <Tabs label="Example" open="board" tabs={TABS.map(([icon, name]) => ({ id: icon, name, icon, href: HERE }))} />
      </Example>
      <Example
        name="Narrow container"
        about="Full-width views (list, grid, table, and board) fill their container and adapt down to phone width."
      >
        <div className="little-room">
          <Whole name="In little room" list={GRID} />
        </div>
      </Example>
      <Example
        name="Reading column"
        about="Reading views such as timelines, documents, and Look dev sit in a centered single column of fixed maximum width."
        wide
      >
        <div className="framed low-room">
          <Room kind="read">
            <div className="line-in-room">
              {Array.from({ length: 12 }, (_, i) => (
                <p key={i}>Line {i + 1} of something to read.</p>
              ))}
            </div>
          </Room>
        </div>
      </Example>
    </Topic>
  );
}
