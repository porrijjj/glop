import { useState } from 'react';
import { Edge } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

/** Its width is only for this example, so it is set here. */
function Try() {
  const [size, setSize] = useState<number>();
  return (
    <div className="framed low">
      <div className="edge-try" style={size === undefined ? {} : { width: size }}>
        Sidebar content
        <Edge label="Resize list" side="right" onSize={setSize} onKeep={setSize} />
      </div>
      <p className="edge-says">{size === undefined ? 'Default width' : `${Math.round(size)} px`}</p>
    </div>
  );
}

export default [
  {
    name: 'Resize handle',
    about: 'Resizes an adjacent pane. Drag, use arrow keys when focused, or double-click to reset.',
    shown: <Try />,
  },
] satisfies Topic[];
