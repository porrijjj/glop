/** Shows the same records another way. */
import type { View } from '#page/data/views.ts';
import { Either } from '#page/pieces/either.tsx';

interface Props {
  /** Those the tab offers, and the one that shows. */
  views: readonly View[];
  view: View;
  onView: (id: string) => void;
}

export function ViewSwitch({ views, view, onView }: Props) {
  if (views.length < 2) return null;
  return <Either label="View" options={views} picked={view.id} onPick={onView} />;
}
