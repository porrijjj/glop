/** What the page remembers of a file at one place, such as which side bar is open and how far somebody zoomed in. */
import { useCallback } from 'react';
import { memory, untilLeft, useMemory } from '#page/data/memory.ts';
import type { Kept, Sight } from '#page/viewer/kept.ts';

export function useKept(place: string): Kept {
  const [side, turnTo] = useMemory(memory.side, place);
  const [room, keepRoom] = useMemory(memory.sideRoom, place);
  const [against, compareWith] = useMemory(memory.against, place);
  const [comparison, keepComparison] = useMemory(memory.comparison, place);
  const [repeats, keepRepeats] = useMemory(memory.repeat);
  const sights = {
    alone: useSight(place),
    both: useSight(`${place}/both`),
    first: useSight(`${place}/first`),
    second: useSight(`${place}/second`),
  };
  return {
    side,
    turnTo,
    room,
    keepRoom,
    against,
    compareWith,
    comparison,
    keepComparison,
    repeats,
    keepRepeats,
    sights,
  };
}

function useSight(place: string): Sight {
  const [before, keep] = useMemory(memory.camera, place);
  const whenLeft = useCallback(
    (seen: () => unknown) =>
      untilLeft(
        () => {},
        () => keep(seen()),
      ),
    [keep],
  );
  return { before, whenLeft };
}
