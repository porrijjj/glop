import { useState } from 'react';
import { Chip, choices, several, Toolbar } from '#page/for-pieces.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { names } from '#extensions/look-dev/page/sample/records.ts';
import { VIEWS, view } from '#extensions/look-dev/page/sample/setup.ts';
import { FEW } from '#extensions/look-dev/page/sample/tabs.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const STAGES = ['Sketch', 'Build', 'Paint'].map((name) => ({ id: name, name }));

function OnFilter() {
  const [picked, setPicked] = useState<readonly string[]>(['Build', 'Paint']);
  if (picked.length === 0) return <p className="quiet">Removed.</p>;
  const rows = several({ options: STAGES, picked, onPick: setPicked, every: 'Any' });
  return (
    <div className="side-by-side">
      <Chip name="Stage" icon="stage" says={picked.join(', ')} rows={rows} onRemove={() => setPicked([])} />
    </div>
  );
}

const { found } = listOf({ view: 'grid', types: ['asset'], of: 12, filters: { stage: ['paint'] } }, [{ records: FEW }]);
const offers = choices.gives.parse({
  version: '1',
  filters: ['asset-type', 'stage'],
  groups: ['asset-type', 'stage'],
  sorts: ['at', 'name'],
  choices: { 'asset-type': ['still', 'moving'], stage: ['sketch', 'build', 'paint'] },
  all: {},
  names,
});

/** With a filter on, so everything it can hold is there. */
const Tools = () => (
  <div inert className="whole low">
    <Toolbar
      place="look-dev/toolbar"
      keeps="look-dev/toolbar"
      found={found}
      offers={offers}
      views={VIEWS.filter(({ id }) => id !== 'timeline')}
      view={view('grid')}
      onView={() => {}}
    />
  </div>
);

export default function ToolbarOfViews() {
  return (
    <Topic
      name="Toolbar"
      about="Single-row bar above every view in a fixed order: search, Filter, active filters, record count, Arrange, and view switcher."
    >
      <Example name="Full width" wide>
        <Tools />
      </Example>
      <Example
        name="Compact"
        about="Never wraps to a second row; active filters collapse into a count on Filter, and buttons switch to icons only."
        wide
      >
        <div className="some-room">
          <Tools />
        </div>
        <div className="little-room">
          <Tools />
        </div>
      </Example>
      <Example name="Active filter" about="Click an active filter chip to adjust its selections or remove it.">
        <OnFilter />
      </Example>
    </Topic>
  );
}
