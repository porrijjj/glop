/** The menu that groups and sorts a tab. */
import type { Offers } from '#page/data/choices.ts';
import type { Found } from '#page/data/lines.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { Resettable } from '#page/pieces/joined.tsx';
import { Menu } from '#page/pieces/menu.tsx';
import { arrangeRows } from './arrangement.ts';
import { roomAt } from './lay-out.ts';
import { useSetupById } from './named.ts';
import { useOrder } from './order.ts';

interface Arranged {
  /** Where the page remembers it. */
  keeps: string;
  found: Found;
  offers: Offers;
  isBoard: boolean;
}

/** What is changed is forgotten once it is as the tab starts, so a tab that starts another way later still does. */
function useArranged({ keeps, found: { uses: used, starts }, offers, isBoard }: Arranged) {
  const byId = useSetupById();
  const [group, setGroup] = useMemory(memory.group, keeps);
  const { by: sort, down, isStart, onSort, reset: resetOrder } = useOrder(keeps, { uses: used, starts });
  const uses = { ...used, sort, down };
  const rows = arrangeRows({
    byId,
    offers,
    uses,
    isBoard,
    onGroup: (to) => setGroup(to === starts.group ? undefined : to),
    onSort,
  });
  const isChanged = (group !== undefined && used.group !== starts.group) || !isStart;
  const reset = () => {
    setGroup();
    resetOrder();
  };
  return { rows, onReset: isChanged ? reset : undefined };
}

/** `step` is how far the toolbar has given way. */
export function Arrange({ step, ...asked }: Arranged & { step: number }) {
  const { rows, onReset } = useArranged(asked);
  return (
    rows.length > 0 && (
      <Resettable what="grouping and sorting" onReset={onReset} {...roomAt(step)}>
        <Menu
          icon="arrange"
          name="Arrange"
          label="Arrange (group and sort)"
          rows={{ kind: 'plain', rows }}
          {...roomAt(step)}
        >
          {step < 1 ? 'Arrange' : undefined}
        </Menu>
      </Resettable>
    )
  );
}
