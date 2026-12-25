/** The menu that groups and sorts a tab. */
import type { PropertyId } from '#calls/shapes/ids.ts';
import type { Offers } from '#page/data/choices.ts';
import type { Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Resettable } from '#page/pieces/joined.tsx';
import { Menu } from '#page/pieces/menu.tsx';
import { arrangeRows } from './arrangement.ts';
import { roomAt } from './lay-out.ts';
import { useSetupById } from './named.ts';

interface Arranged {
  place: string;
  found: Found;
  offers: Offers;
  isBoard: boolean;
}

/** What is changed is forgotten once it is as the tab starts, so a tab that starts another way later still does. */
function useArranged({ place, found: { uses: used, starts }, offers, isBoard }: Arranged) {
  const byId = useSetupById();
  const [group, setGroup] = useMemory(memory.group, place);
  const [order, setOrder] = useMemory(memory.order, place);
  const uses = { ...used, ...(order && { sort: order.by, down: order.down }) };
  const isStart = (by: PropertyId, down: boolean) => by === starts.sort && down === starts.down;
  const rows = arrangeRows({
    byId,
    offers,
    uses,
    isBoard,
    onGroup: (to) => setGroup(to === starts.group ? undefined : to),
    onSort: (by, down) => setOrder(isStart(by, down) ? undefined : { by, down }),
  });
  const isChanged = (group !== undefined && used.group !== starts.group) || !isStart(uses.sort, uses.down);
  const reset = () => {
    setGroup();
    setOrder();
  };
  return { rows, onReset: isChanged ? reset : undefined };
}

/** `step` is how far the toolbar has given way. */
export function Arrange({ step, ...asked }: Arranged & { step: number }) {
  const { rows, onReset } = useArranged(asked);
  return (
    rows.length > 0 && (
      <Resettable what="grouping and sort" onReset={onReset} {...roomAt(step)}>
        <Menu
          icon="arrange"
          name="Arrange"
          label="Arrange: group and sort"
          rows={{ kind: 'plain', rows }}
          {...roomAt(step)}
        >
          {step < 1 ? 'Arrange' : undefined}
        </Menu>
      </Resettable>
    )
  );
}
