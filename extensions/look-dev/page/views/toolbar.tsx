import { useState } from 'react';
import { Chip, several, type Way } from '#page/for-pieces.ts';
import { propertyOf } from '#extensions/look-dev/page/sample/setup.ts';
import { ASSETS } from '#extensions/look-dev/page/sample/tabs.ts';
import { type Has, Tools } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const STAGES = (propertyOf('stage')?.choices ?? []).map(({ id, name }) => ({ id: String(id), name }));
const nameOf = (id: string) => STAGES.find((one) => one.id === id)?.name ?? id;

function OnFilter() {
  const [picked, setPicked] = useState<readonly string[]>(['build', 'paint']);
  const [way, onTurn] = useState<Way>('is not');
  if (picked.length === 0) return <p className="quiet">Removed.</p>;
  const rows = several({ options: STAGES, picked, onPick: setPicked, every: 'Any', turn: { way, onTurn } });
  const says = picked.map(nameOf).join(', ');
  return (
    <div className="side-by-side">
      <Chip name="Stage" icon="stage" way={way} says={says} rows={rows} onRemove={() => setPicked([])} />
    </div>
  );
}

const START: Has = { ...ASSETS, filters: { stage: ['build', 'paint'] } };
const VIEWS = ['list', 'grid', 'table', 'board'];

export default function ToolbarOfViews() {
  return (
    <Topic
      name="Toolbar"
      about="A single row above every view in this order: search, Filter, active filters, record count, Arrange, and the view switch."
    >
      <Example name="Full width" wide>
        <Tools name="Full width" start={START} views={VIEWS} />
      </Example>
      <Example
        name="Compact"
        about="Stays on one row in tight spaces: active filters collapse into a count on Filter, and buttons hide their labels."
        wide
      >
        <div className="some-room">
          <Tools name="Some room" start={START} views={VIEWS} />
        </div>
        <div className="little-room">
          <Tools name="Little room" start={START} views={VIEWS} />
        </div>
      </Example>
      <Example name="Active filter" about="Click the label to change selections, or × to remove the filter.">
        <OnFilter />
      </Example>
    </Topic>
  );
}
