/**
 * For the link of a card or a tile, which lies over all of it. A browser would drag it away, and then nothing in there can be
 * dragged, such as a model that turns. So nobody drags it, and a drag doesn't open it either.
 */
import type { ComponentProps } from 'react';

/** Whether the last press became a drag. There is only one at a time, and it can end on another link. */
let isDrag = false;

export const wholeLink: ComponentProps<'a'> = {
  onPointerDown: () => {
    isDrag = false;
  },
  onDragStart: (event) => {
    event.preventDefault();
    isDrag = true;
  },
  onClick: (event) => {
    const isByKey = event.detail === 0;
    if (isDrag && !isByKey) event.preventDefault();
  },
};
