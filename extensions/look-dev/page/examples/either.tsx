import { useState, type ComponentProps } from 'react';
import { Either } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

const LOOKS = [
  { id: 'split', name: 'Split' },
  { id: 'overlay', name: 'Overlay' },
];
const VIEWS = (['list', 'grid', 'table', 'board'] as const).map((id) => ({
  id,
  name: id.replace(/^./u, (first) => first.toUpperCase()),
  icon: id,
}));

function Try({ label, options }: Pick<ComponentProps<typeof Either>, 'label' | 'options'>) {
  const [picked, setPicked] = useState(options[0]?.id ?? '');
  return (
    <div>
      <Either label={label} options={options} picked={picked} onPick={setPicked} />
    </div>
  );
}

export default [
  {
    name: 'Segmented control',
    about: 'A single-choice toggle group. Hover over an icon to see its label.',
    shown: (
      <>
        <Try label="Comparison" options={LOOKS} />
        <Try label="View" options={VIEWS} />
      </>
    ),
  },
] satisfies Topic[];
