import { useState } from 'react';
import { ViewSwitch } from '#page/for-pieces.ts';
import { listOf } from '#extensions/look-dev/page/sample/lists.ts';
import { VIEWS, view } from '#extensions/look-dev/page/sample/setup.ts';
import { FEW } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const all = [{ records: FEW }];
const columns = ['status', 'stage', 'asset-type', 'comments', 'at'];
const LISTS = {
  list: listOf({ view: 'list', types: ['asset'] }, all),
  grid: listOf({ view: 'grid', types: ['asset'] }, all),
  table: listOf({ view: 'table', types: ['asset'], columns }, all),
  board: listOf({ view: 'board', types: ['asset'], group: 'status' }, [
    { choice: 'to-do', records: ['rope'] },
    { choice: 'in-progress', records: ['boat'] },
    { choice: 'in-review', records: ['narrow'] },
    { choice: 'needs-changes', records: ['lantern'] },
    { choice: 'done', records: ['toy'] },
  ]),
};
type Id = keyof typeof LISTS;
const isOne = (id: string): id is Id => id in LISTS;

export default function Switching() {
  const [picked, setPicked] = useState<Id>('table');
  return (
    <Topic
      name="View switching"
      about="Displays a tab’s records in different layouts while preserving search, filters, grouping, and sort order."
    >
      <Example
        name="Interactive switcher"
        about="Try switching layouts here. Clicking records to open them is disabled in this preview."
        wide
      >
        <span>
          <ViewSwitch
            views={VIEWS.filter(({ id }) => isOne(id))}
            view={view(picked)}
            onView={(id) => isOne(id) && setPicked(id)}
          />
        </span>
        <Whole key={picked} name="Assets" list={LISTS[picked]} open="lantern" />
      </Example>
    </Topic>
  );
}
