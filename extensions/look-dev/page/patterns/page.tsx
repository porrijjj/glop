import { InSectionContext, Room, Tabs, Timeline } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';
import { HARBOR_LOG } from '#extensions/look-dev/page/sample/events.ts';
import { ASSETS, GRID, VIEWS } from '#extensions/look-dev/page/sample/tabs.ts';
import { type Has, Tab } from '#extensions/look-dev/page/sample/whole.tsx';

const FOUR: Has = { ...ASSETS, records: ['lantern', 'boat', 'narrow', 'toy'] };

/** Lower than what is in it, so it scrolls, and the way back to its top comes with that. */
const Read = () => (
  <div className="whole scrolls">
    <Tabs
      label="Example of a page"
      open="activity"
      tabs={[
        { id: 'work', name: 'Open work', icon: 'board', href: HERE },
        { id: 'activity', name: 'Activity', icon: 'clock', href: HERE },
      ]}
    />
    <Room kind="read">
      <InSectionContext value>
        <Timeline list={HARBOR_LOG} place="look-dev/read" />
      </InSectionContext>
    </Room>
  </div>
);

export default {
  name: 'Page',
  about: 'The frame that holds every tab and view.',
  examples: [
    { name: 'To look through', size: 'wide', shows: <Tab name="To look through" start={GRID} views={VIEWS} /> },
    { name: 'To read', size: 'half', shows: <Read /> },
    { name: 'Narrow', size: 'half', shows: <Tab name="Narrow" start={FOUR} views={['list', 'grid']} /> },
  ],
  rules: [
    'The title, tabs, and toolbar stay pinned; only the content below scrolls.',
    'Views for looking through records use the full window; reading views use one centered column.',
    'Adapt to the space the view has, not the window size.',
  ],
} satisfies Part;
