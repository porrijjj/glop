/** What is in a tab. Beside a list there is only the name of the open record until Details are here. */
import { useQuery } from '@tanstack/react-query';
import type { RecordId } from '#calls/shapes/ids.ts';
import { useOffers } from '#page/data/choices.ts';
import { useConnection } from '#page/data/connection.ts';
import { useList } from '#page/data/lines.ts';
import { useProject, type Setup } from '#page/data/project.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { Says } from '#page/pieces/says.tsx';
import { View } from '#page/views/view.tsx';
import { useQuestion } from './question.ts';

export function TabView({ page, tab }: { page: string; tab: Setup['pages'][number]['tabs'][number] }) {
  const place = `${page}/${tab.id}`;
  const question = useQuestion(place, tab);
  const list = useList(question, place);
  const offers = useOffers(place, question.filters);
  const { found, error } = list;
  if (!found || !offers) return error ? <Says>{error.message}</Says> : null;
  return (
    <View
      place={place}
      tab={tab}
      list={list}
      found={found}
      offers={offers}
      beside={(record, back) => <Beside record={record} back={back} />}
    />
  );
}

function Beside({ record, back }: { record: RecordId; back: string | null }) {
  const { ask } = useConnection();
  const { id: project } = useProject();
  const { data } = useQuery(ask.show.queryOptions({ project, name: record }));
  return (
    <header className="flex min-h-title flex-none items-center gap-4 px-side">
      {back !== null && (
        <a
          href={back}
          title="Back to the list"
          className="-ml-2 flex min-h-control-2 items-center rounded-2 px-2 hover:bg-sunk"
        >
          <Icon name="left" label="Back to the list" />
        </a>
      )}
      <h2 className="text-4 leading-1 font-2 tracking-snug wrap-anywhere">{data?.row.name}</h2>
    </header>
  );
}
