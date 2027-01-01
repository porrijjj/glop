import { useState } from 'react';
import { Edge } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

/** The size of what can be dragged is only for this example, so it is set here. */
function Drag({ side }: { side: 'right' | 'above' }) {
  const [size, setSize] = useState<number>();
  const isHigh = side === 'above';
  return (
    <div className={`framed edge-room ${isHigh ? 'below' : ''}`}>
      <p className="quiet">{size === undefined ? 'Default size' : `${Math.round(size)} px`}</p>
      <div className="edge-try" style={size === undefined ? {} : { [isHigh ? 'height' : 'width']: size }}>
        {isHigh ? 'Comments' : 'List'}
        <Edge label={isHigh ? 'Resize comments' : 'Resize list'} side={side} onSize={setSize} onKeep={setSize} />
      </div>
    </div>
  );
}

export default {
  name: 'Resize edge',
  about: 'Gives a pane more or less room.',
  examples: [
    { name: 'Beside', size: 'half', shows: <Drag side="right" /> },
    { name: 'Below', size: 'half', shows: <Drag side="above" /> },
  ],
  rules: [
    'Drag it or use the arrow keys.',
    'Double-click to restore the default size.',
    'Every pane has a minimum size so nothing inside disappears.',
  ],
} satisfies Part;
