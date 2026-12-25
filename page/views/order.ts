import type { PropertyId } from '#calls/shapes/ids.ts';
import type { Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';

/** What a tab is sorted by, which its menu and the headings of its table change. */
export function useOrder(place: string, { uses, starts }: Pick<Found, 'uses' | 'starts'>) {
  const [order, setOrder] = useMemory(memory.order, place);
  const { by, down } = order ?? { by: uses.sort, down: uses.down };
  const starting = (id: PropertyId, isDown: boolean) => id === starts.sort && isDown === starts.down;
  return {
    by,
    down,
    isStart: starting(by, down),
    onSort: (id: PropertyId, isDown: boolean) => setOrder(starting(id, isDown) ? undefined : { by: id, down: isDown }),
    reset: () => setOrder(),
  };
}
