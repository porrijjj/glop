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
      about="Every type has the same card. The icon before the title says what it is, and the project settings say which properties it shows."
    >
      <Example
        name="Work"
        about="An epic with a bar for all of its work, a task, and an asset with one bar for each stage."
        wide
      >
        <Cards of={['pier', 'hook', 'lantern']} />
      </Example>
      <Example
        name="Users"
        about="In place of an icon and a picture, a user has their initials in their own color and the names of their open work. People are round, agents are square."
        wide
      >
        <Cards of={['theo', 'maker']} />
        <div className="as-list">
          <Whole name="Users" start={USERS} />
        </div>
      </Example>
      <Example name="Validations and tools" about="What extensions bring for the stages of an asset." wide>
        <Cards of={['outline', 'turntable']} />
      </Example>
      <Example
        name="Edge cases"
        about="An asset forked from another one, with a badge after its name. A task with a very long title and text. An asset without a picture."
        wide
      >
        <Cards of={['narrow', 'bracket', 'rope']} />
      </Example>
    </Topic>
  );
}
