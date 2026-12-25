/** What a tab can be grouped and sorted by, as a menu. */
import type { PropertyId } from '#calls/shapes/ids.ts';
import type { Offers } from '#page/data/choices.ts';
import type { Found } from '#page/data/lines.ts';
import { one, type MenuRow } from '#page/pieces/choices.ts';
import { iconOf } from '#page/pieces/icons.ts';
import type { Property, useSetupById } from './named.ts';

type Uses = Found['uses'];

interface Asked {
  byId: ReturnType<typeof useSetupById>;
  offers: Offers;
  uses: Uses;
  /** A board always has columns. */
  isBoard: boolean;
  onGroup: (group: Uses['group']) => void;
  onSort: (by: PropertyId, down: boolean) => void;
}

const RECENT = ['Newest first', 'Oldest first'];
const HIGHEST = ['Highest first', 'Lowest first'];
/** The two ways to sort by a property, from the top first. */
const ways: Record<Property['kind'], readonly string[]> = {
  text: ['Z to A', 'A to Z'],
  choice: ['Descending', 'Ascending'],
  share: HIGHEST,
  number: HIGHEST,
  link: HIGHEST,
  date: RECENT,
  'date-time': RECENT,
};
/** Letters and lists start from their beginning, and everything else from the top. */
export const startsDown = ({ kind }: Property) => kind !== 'text' && kind !== 'choice';

const options = (all: readonly Property[]) =>
  all.map(({ id, name, icon }) => (icon === undefined ? { id, name } : { id, name, icon: iconOf(icon) }));

export function arrangeRows({ byId: { properties }, offers, uses, isBoard, onGroup, onSort }: Asked): MenuRow[] {
  const known = (ids: readonly PropertyId[]) => ids.flatMap((id) => properties.get(id) ?? []);
  const [groups, sorts] = [known(offers.groups), known(offers.sorts)];
  const by = properties.get(uses.sort);
  const none = { name: 'None', onPick: () => onGroup('none') };
  const rows: MenuRow[] = [];
  if (groups.length > 0) {
    const pick = (id: string) => onGroup(groups.find((group) => group.id === id)?.id ?? 'none');
    const menu = one({ options: options(groups), picked: uses.group, onPick: pick, ...(!isBoard && { none }) });
    rows.push({ id: 'group', name: 'Group by', says: properties.get(uses.group)?.name ?? 'None', opens: menu });
  }
  if (by && sorts.length > 1) {
    const pick = (id: string) => {
      const next = properties.get(id);
      if (next) onSort(next.id, startsDown(next));
    };
    const menu = one({ options: options(sorts), picked: by.id, onPick: pick });
    rows.push(
      { id: 'sort', name: 'Sort by', says: by.name, opens: menu },
      {
        id: 'order',
        name: 'Order',
        says: ways[by.kind][uses.down ? 0 : 1] ?? '',
        sign: uses.down ? 'descending' : 'ascending',
        onChoose: () => onSort(by.id, !uses.down),
      },
    );
  }
  return rows;
}
