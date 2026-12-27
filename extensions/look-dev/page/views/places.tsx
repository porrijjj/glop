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

export default function Places() {
  return (
    <Topic
      name="Where a view stands"
      about="Tabs and toolbar stay, and only what is under them scrolls. A view asks for the room of its place, never for that of the window."
    >
      <Example
        name="Tabs"
        about="One row, whatever happens. While there is more to one side, that end fades and has an arrow."
        wide
      >
        <Tabs label="Example" open="board" tabs={TABS.map(([icon, name]) => ({ id: icon, name, icon, href: HERE }))} />
      </Example>
      <Example
        name="In little room"
        about="The grid from above, as wide as a phone. Lists, grids, tables, and boards always use all the room there is."
      >
        <div className="little-room">
          <Whole name="In little room" list={GRID} />
        </div>
      </Example>
      <Example
        name="To read"
        about="A timeline or a document stands in one column of the same width everywhere, in the middle of its place. So does this page."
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
