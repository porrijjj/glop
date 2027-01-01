import { type Has, Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const TASKS = { view: 'grid', types: ['tasks/task'] } as const;
const BY_STATUS: Has = {
  ...TASKS,
  records: ['hook', 'cage', 'barrels', 'gulls'],
  group: 'status',
  closed: ['status:done'],
};
const BY_PLACE: Has = { ...TASKS, records: ['hook', 'cage', 'barrels'], group: 'place' };
const BY_EPIC: Has = {
  view: 'grid',
  types: ['tasks/epic', 'tasks/task'],
  records: ['pier', 'hook', 'cage', 'barrels'],
  group: 'tasks/epic',
};
const IN_LIST: Has = { ...BY_EPIC, view: 'list' };
const COLUMNS: Has = { ...BY_EPIC, view: 'board' };

export default function Groups() {
  return (
    <Topic
      name="Groups"
      about="Groups records under a heading for each status, location, or other fixed property, styled like that value elsewhere. Click the arrow to collapse a group."
    >
      <Example name="By status" about="Each heading shows the status and its dot. Done is collapsed here." wide>
        <Whole name="By status" start={BY_STATUS} />
      </Example>
      <Example name="By location" about="Each heading appears as a pill, as for any pill property." wide>
        <Whole name="By location" start={BY_PLACE} />
      </Example>
      <Example
        name="By epic"
        about="Each heading is a record: click its name to open it, or the arrow to collapse the group. Records without an epic appear last under a plain heading."
        wide
      >
        <Whole name="By epic" start={BY_EPIC} />
      </Example>
      <Example name="In a list" about="An epic appears as a normal row above its nested tasks.">
        <div className="as-list">
          <Whole name="In a list" start={IN_LIST} />
        </div>
      </Example>
      <Example name="On a board" about="Board columns cannot be collapsed, so headings have no arrow." wide>
        <Whole name="On a board" start={COLUMNS} />
      </Example>
    </Topic>
  );
}
