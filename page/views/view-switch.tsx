/** Shows the same records another way. */
import { Either } from '#page/pieces/either.tsx';
import { iconOf, type IconName } from '#page/pieces/icons.ts';

const VIEWS: Readonly<Record<string, { name: string; icon: IconName }>> = {
  list: { name: 'List', icon: 'list' },
  grid: { name: 'Grid', icon: 'grid' },
  table: { name: 'Table', icon: 'table' },
  board: { name: 'Board', icon: 'board' },
  timeline: { name: 'Timeline', icon: 'clock' },
};

interface Props {
  /** Those the tab offers, and the one that shows. */
  views: readonly string[];
  view: string;
  onView: (view: string) => void;
}

export function ViewSwitch({ views, view, onView }: Props) {
  if (views.length < 2) return null;
  const options = views.map((id) => Object.assign({ id }, VIEWS[id] ?? { name: id, icon: iconOf(id) }));
  return <Either label="View" options={options} picked={view} onPick={onView} />;
}
