import { useState } from 'react';
import { Edge } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

/** Its width is only for this example, so it is set here. */
function Try() {
  const [size, setSize] = useState<number>();
  return (
    <div className="framed low">
      <div className="edge-try" style={size === undefined ? {} : { width: size }}>
        Beside a record
        <Edge label="Width of the list" side="right" onSize={setSize} onKeep={setSize} />
      </div>
      <p className="edge-says">{size === undefined ? 'As wide as usual' : `${Math.round(size)} px`}</p>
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
