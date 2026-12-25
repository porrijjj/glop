/** What the page remembers of a file at one place, such as which side bar is open and how far somebody zoomed in. */
import { useCallback } from 'react';
import { memory, untilLeft, useMemory } from '#page/data/memory.ts';
import type { Kept } from '#page/viewer/kept.ts';

export function useKept(place: string): Kept {
  const [side, turnTo] = useMemory(memory.side, place);
  const [room, keepRoom] = useMemory(memory.sideRoom, place);
  const [before, keep] = useMemory(memory.camera, place);
  const [repeats, keepRepeats] = useMemory(memory.repeat);
  const whenLeft = useCallback(
    (seen: () => unknown) =>
      untilLeft(
        () => {},
        () => keep(seen()),
      ),
    [keep],
  );
  return { side, turnTo, room, keepRoom, repeats, keepRepeats, before, whenLeft };
}
