/** A tab beside Details with what happened to this record alone. */
import { useList } from '#page/data/lines.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { Timeline } from '#page/views/timeline.tsx';
import type { Tab } from './section-tab.tsx';

export function LogTab({ asks, tab, place }: { asks: string; tab: Tab; place: string }) {
  const list = useList({ tab: asks, view: tab.first }, place);
  const { found, error } = list;
  if (found) return <Timeline ofOne list={{ ...list, found }} place={place} />;
  return error && <SaysInMiddle says={error.message} />;
}
