import { RecordCard, useShown } from '#page/for-pieces.ts';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';
import { type Has, Whole } from '#extensions/look-dev/page/sample/whole.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

function Cards({ of }: { of: readonly string[] }) {
  const shown = useShown()(names);
  return (
    <div className="three-across">
      {of.map((id) => (
        <RecordCard key={id} shown={shown} row={recordOf(id)} />
      ))}
    </div>
  );
}

const USERS: Has = { view: 'list', types: ['user'], records: ['iris', 'theo', 'maker'] };

export default function Types() {
  return (
    <Topic
      name="Cards by type"
      about="All types share the same card layout. The icon before the title identifies the type, and project settings choose which properties appear."
    >
      <Example
        name="Work"
        about="An epic with an overall progress bar, a task, and an asset with a segmented stage bar."
        wide
      >
        <Cards of={['pier', 'hook', 'lantern']} />
      </Example>
      <Example
        name="Users"
        about="Users show colored initials instead of an icon and thumbnail, along with their open work. People are round; agents are square."
        wide
      >
        <Cards of={['theo', 'maker']} />
        <div className="as-list">
          <Whole name="Users" start={USERS} />
        </div>
      </Example>
      <Example
        name="Validations and tools"
        about="Validations and tools provided by extensions for an asset’s stages."
        wide
      >
        <Cards of={['outline', 'turntable']} />
      </Example>
      <Example
        name="Edge cases"
        about="A forked asset with a badge after its name, a task with a long title and description, and an asset without a thumbnail."
        wide
      >
        <Cards of={['narrow', 'bracket', 'rope']} />
      </Example>
    </Topic>
  );
}
