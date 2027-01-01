import { useState } from 'react';
import { Chip, several, type Way } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { propertyOf } from '#extensions/look-dev/page/sample/setup.ts';
import { ASSETS, VIEWS } from '#extensions/look-dev/page/sample/tabs.ts';
import { type Has, Tools } from '#extensions/look-dev/page/sample/whole.tsx';

const STAGES = (propertyOf('stage')?.choices ?? []).map(({ id, name }) => ({ id: String(id), name }));
const nameOf = (id: string) => STAGES.find((one) => one.id === id)?.name ?? id;

function OnFilter() {
  const [picked, setPicked] = useState<readonly string[]>(['build', 'paint']);
  const [way, onTurn] = useState<Way>('is not');
  if (picked.length === 0) return <p className="quiet">Removed.</p>;
  const rows = several({ options: STAGES, picked, onPick: setPicked, every: 'Any', turn: { way, onTurn } });
  const says = picked.map(nameOf).join(', ');
  return <Chip name="Stage" icon="stage" way={way} says={says} rows={rows} onRemove={() => setPicked([])} />;
}

const START: Has = { ...ASSETS, filters: { stage: ['build', 'paint'] } };

export default {
  name: 'Toolbar',
  about: 'Finds, filters, and arranges a tab’s records.',
  examples: [
    { name: 'Full width', size: 'wide', shows: <Tools name="Full width" start={START} views={VIEWS} /> },
    { name: 'Less room', size: 'most', shows: <Tools name="Less room" start={START} views={VIEWS} /> },
    { name: 'Little room', size: 'half', shows: <Tools name="Little room" start={START} views={VIEWS} /> },
    { name: 'Active filter', shows: <OnFilter /> },
  ],
  rules: [
    'Always in this order: search, Filter, active filters, record count, Arrange, view switch.',
    'Always a single row. When narrow, filters collapse to a count and buttons drop their labels.',
    'A reset button appears only when something differs from the tab’s defaults.',
    'Switching the view changes nothing else.',
  ],
} satisfies Part;
