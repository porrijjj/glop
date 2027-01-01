import { useState, type ComponentProps } from 'react';
import { Either } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

function Choice(props: Pick<ComponentProps<typeof Either>, 'label' | 'options' | 'wide'>) {
  const [picked, setPicked] = useState(props.options[0]?.id ?? '');
  return <Either {...props} picked={picked} onPick={setPicked} />;
}

const named = (...names: readonly string[]) => names.map((name) => ({ id: name, name }));
const VIEWS = (['list', 'grid', 'table', 'board'] as const).map((id) => ({
  id,
  name: id.replace(/^./u, (first) => first.toUpperCase()),
  icon: id,
}));

export default {
  name: 'Segmented control',
  about: 'Switches between a few visible options.',
  examples: [
    { name: 'Words', shows: <Choice label="Comparison" options={named('Split', 'Overlay')} /> },
    { name: 'Icons', shows: <Choice label="View" options={VIEWS} /> },
    { name: 'Full width', size: 'card', shows: <Choice wide label="Filter" options={named('Is', 'Is not')} /> },
  ],
  rules: [
    'Exactly one option is always selected.',
    'With more than five options, or with long names, use a menu.',
    'It switches at once. To run an action, use a button.',
  ],
} satisfies Part;
