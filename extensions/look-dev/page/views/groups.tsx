import { type Has, Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const TASKS = { view: 'grid', types: ['task'] } as const;
const BY_STATUS: Has = {
  ...TASKS,
  records: ['hook', 'cage', 'barrels', 'gulls'],
  group: 'status',
  closed: ['status:done'],
};
const BY_PLACE: Has = { ...TASKS, records: ['hook', 'cage', 'barrels'], group: 'place' };
const BY_EPIC: Has = {
  view: 'grid',
  types: ['epic', 'task'],
  records: ['pier', 'hook', 'cage', 'barrels'],
  group: 'epic',
};
const IN_LIST: Has = { ...BY_EPIC, view: 'list' };
const COLUMNS: Has = { ...BY_EPIC, view: 'board' };

export default function Groups() {
  return (
    <Topic
      name="Groups"
      about="Records can stand under a heading for each status, location, or other fixed choice. The heading looks like that value everywhere else. Its arrow collapses the group."
    >
      <Example name="By status" about="The heading is a status, with its dot. Done is collapsed here." wide>
        <Whole name="By status" start={BY_STATUS} />
      </Example>
      <Example name="By location" about="The heading is a pill, as for every other property that has pills." wide>
        <Whole name="By location" start={BY_PLACE} />
      </Example>
      <Example
        name="By epic"
        about="The heading is a record, so a click on its name opens it and only the arrow collapses the group. The records without an epic stand last, under plain text."
        wide
      >
        <Whole name="By epic" start={BY_EPIC} />
      </Example>
      <Example name="In a list" about="In a list and a table, an epic is a normal row above its tasks.">
        <div className="as-list">
          <Whole name="In a list" start={IN_LIST} />
        </div>
      </Example>
      <Example name="On a board" about="Columns can’t be collapsed, so their headings have no arrow." wide>
        <Whole name="On a board" start={COLUMNS} />
      </Example>
    </Topic>
  );
}
