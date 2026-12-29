/** What is in a tab. */
import type { Setup } from '#page/data/project.ts';
import { useViews } from '#page/data/views.ts';
import { ViewAlone } from '#page/views/view-alone.tsx';
import { RecordBeside } from './record-beside.tsx';
import { RecordsIn } from './records-in.tsx';

interface Props {
  page: string;
  tab: Setup['pages'][number]['tabs'][number];
}

export function TabView({ page, tab }: Props) {
  const [first] = useViews([tab.first]);
  if (first?.lines === 'none') return <ViewAlone view={first} tab={tab} />;
  const place = `${page}/${tab.id}`;
  return (
    <RecordsIn
      where={{ asks: place, place, keeps: place }}
      tab={tab}
      beside={(record, back) => <RecordBeside record={record} back={back} />}
    />
  );
}
