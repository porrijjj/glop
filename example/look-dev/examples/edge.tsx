import { useState } from 'react';
import { Edge } from '#page/pieces/edge.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

/** Its width is only for this example, so it is set here. */
function Try() {
  const [size, setSize] = useState<number>();
  return (
    <div className="flex h-title rounded-3 border border-line">
      <div className="edge-try" style={size === undefined ? {} : { width: size }}>
        Beside a record
        <Edge label="Width of the list" side="right" onSize={setSize} onKeep={setSize} />
      </div>
      <p className="p-3 text-soft">{size === undefined ? 'As wide as usual' : `${Math.round(size)} px`}</p>
    </div>
  );
}

export default [
  {
    name: 'Edge to drag',
    about:
      'Gives an area more or less room. Drag it, use the arrows when it has the focus, or click it twice to go back.',
    shown: <Try />,
  },
] satisfies Topic[];
