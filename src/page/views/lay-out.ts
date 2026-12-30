/** How a view follows the room there is. */
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** How wide something is, or null until it is there. Put `ref` on it. */
export function useWidth() {
  const [width, setWidth] = useState<number | null>(null);
  const ref = useCallback((box: HTMLElement | null) => {
    const measure = () => setWidth(box?.offsetWidth ?? null);
    const sizes = new ResizeObserver(measure);
    if (box) sizes.observe(box);
    measure();
    return () => sizes.disconnect();
  }, []);
  return [width, ref] as const;
}

/** Whether there is no room for a record beside a view. */
export const isTooNarrow = (width: number) => width < 821;

/** How many steps a row can give way. */
const STEPS = 4;

/**
 * One row whatever its width. When what it holds needs more room than there is, it gives way step by step, and draws each
 * step itself. That starts again from none when its width or what it `says` changes. Put `ref` on it.
 */
export function useGivingWay(says: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, measure] = useWidth();
  const now = `${width} ${says}`;
  const [given, setGiven] = useState({ now, step: 0 });
  if (given.now !== now) setGiven({ now, step: 0 });
  useLayoutEffect(() => {
    const { current } = ref;
    if (current && given.step < STEPS && current.scrollWidth > current.clientWidth) {
      setGiven({ now, step: given.step + 1 });
    }
  }, [now, given]);
  useLayoutEffect(() => measure(ref.current), [measure]);
  return { ref, step: given.step };
}

/** How little room a button of that row has beside its words. */
export const roomAt = (step: number) => {
  if (step < 1) return {};
  return { room: step > 3 ? 'tightest' : 'tight' } as const;
};

/** From how wide a view on there is room for so many cards side by side, and the room between them. */
const COLUMNS = [
  { from: 1720, across: 5, look: 'grid-cols-5 gap-x-5' },
  { from: 1340, across: 4, look: 'grid-cols-4 gap-x-5' },
  { from: 881, across: 3, look: 'grid-cols-3 gap-x-5' },
];
const LEAST = { across: 2, look: 'grid-cols-2 gap-x-4' };

export const columnsIn = (width: number) => COLUMNS.find(({ from }) => width >= from) ?? LEAST;
