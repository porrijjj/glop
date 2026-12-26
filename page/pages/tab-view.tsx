/** What is in a tab. */
import type { Setup } from '#page/data/project.ts';
import { useViews } from '#page/data/views.ts';
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { View, ViewAlone } from '#page/views/view.tsx';
import { useTab } from './question.ts';
import { RecordBeside } from './record-beside.tsx';

interface Props {
  page: string;
  tab: Setup['pages'][number]['tabs'][number];
}

export function TabView({ page, tab }: Props) {
  const [first] = useViews([tab.first]);
  return first?.lines === 'none' ? <ViewAlone view={first} tab={tab} /> : <Records page={page} tab={tab} />;
}

function Records({ page, tab }: Props) {
  const place = `${page}/${tab.id}`;
  const { list, offers } = useTab({ asks: place, place, keeps: place }, tab);
  const { found, error } = list;
  if (!found || !offers) return error && <SaysInMiddle says={error.message} />;
  return (
    <View
      {...{ place, tab, offers }}
      list={{ ...list, found }}
      keeps={place}
      beside={(record, back) => <RecordBeside record={record} back={back} />}
    />
  );
}
