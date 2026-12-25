/** What is in a tab. */
import type { Setup } from '#page/data/project.ts';
import { Says } from '#page/pieces/says.tsx';
import { View } from '#page/views/view.tsx';
import { useTab } from './question.ts';
import { RecordBeside } from './record-beside.tsx';

export function TabView({ page, tab }: { page: string; tab: Setup['pages'][number]['tabs'][number] }) {
  const place = `${page}/${tab.id}`;
  const { list, offers } = useTab({ asks: place, place, keeps: place }, tab);
  const { found, error } = list;
  if (!found || !offers) return error ? <Says>{error.message}</Says> : null;
  return (
    <View
      {...{ place, tab, offers }}
      list={{ ...list, found }}
      keeps={place}
      beside={(record, back) => <RecordBeside record={record} back={back} />}
    />
  );
}
