/** What the page remembers of a file at one place, such as which side bar is open and how far somebody zoomed in. */
import { useCallback } from 'react';
import { memory, untilLeft, useMemory } from '#page/data/memory.ts';
import type { Kept, Sight } from '#page/viewer/kept.ts';

/** The side bar belongs to `place`, so it stays from file to file there. What somebody saw of this one is kept at `own`. */
export function useKept(place: string, own = place): Kept {
  const [side, turnTo] = useMemory(memory.side, place);
  const [room, keepRoom] = useMemory(memory.sideRoom, place);
  const [against, compareWith] = useMemory(memory.against, own);
  const [comparison, keepComparison] = useMemory(memory.comparison, own);
  const [repeats, keepRepeats] = useMemory(memory.repeat);
  const [choices, keepChoices] = useMemory(memory.display);
  const sights = {
    alone: useSight(own),
    both: useSight(`${own}/both`),
    first: useSight(`${own}/first`),
    second: useSight(`${own}/second`),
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
    choices,
    keepChoices,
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
